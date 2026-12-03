const fs = require('node:fs');
const path = require('node:path');
const admin = require('firebase-admin');

if (!admin.apps.length) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();
const messaging = admin.messaging();

async function sendBulletinNotification() {
  const bulletinsPath = path.resolve(process.cwd(), 'bulletins.json');
  const raw = fs.readFileSync(bulletinsPath, 'utf8');
  const parsed = JSON.parse(raw);
  const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.bulletins) ? parsed.bulletins : []);

  if (list.length === 0) {
    console.log('bulletins.json is empty. Nothing to notify.');
    return;
  }

  const latest = list[0];
  if (!latest || !latest.id || !latest.title) {
    console.log('Top bulletin is missing id or title. Skipping.');
    return;
  }

  const forceResend = process.env.FORCE_RESEND === 'true';
  const stateRef = db.collection('meta').doc('bulletin_broadcast');
  const stateSnap = await stateRef.get();
  const lastNotifiedId = stateSnap.exists ? stateSnap.data()?.lastNotifiedId : null;

  if (!forceResend && lastNotifiedId === latest.id) {
    console.log(`Bulletin "${latest.id}" was already notified. Skipping duplicate push.`);
    return;
  }

  const snapshot = await db.collection('fcm_tokens').get();
  if (snapshot.empty) {
    console.log('No registered devices found in fcm_tokens.');
    return;
  }

  const tokenToDocIds = new Map();
  snapshot.docs.forEach((doc) => {
    const data = doc.data() || {};
    const actualToken = data.token || doc.id;
    if (actualToken && typeof actualToken === 'string' && actualToken.length > 20) {
      if (!tokenToDocIds.has(actualToken)) tokenToDocIds.set(actualToken, []);
      tokenToDocIds.get(actualToken).push(doc.id);
    }
  });

  const uniqueTokens = Array.from(tokenToDocIds.keys());
  if (uniqueTokens.length === 0) {
    console.log('No valid FCM tokens found.');
    return;
  }

  const cityPrefix = latest.city ? ` (${latest.city})` : '';
  const title = `📢 T&C Bulletin${cityPrefix}: ${latest.title}`.slice(0, 120);
  const rawPreview = latest.paragraphs?.[0] || latest.closingNote || 'Tap to read the full T&C Official Bulletin.';
  const body = `${latest.dateBadge ? latest.dateBadge + ' — ' : ''}${rawPreview}`.slice(0, 220);
  const targetUrl = `https://tastyandcomfort.github.io/news/?bulletin=${encodeURIComponent(latest.id)}`;
  const tag = `tc-bulletin-${String(latest.id).replace(/[^a-zA-Z0-9_-]/g, '')}`;

  console.log(`Sending Bulletin Notification: "${title}"`);
  console.log(`Target URL: ${targetUrl}`);
  console.log(`Broadcasting to ${uniqueTokens.length} device(s)...`);

  let totalSuccess = 0;
  let totalFailure = 0;
  const staleDocIds = [];

  for (let i = 0; i < uniqueTokens.length; i += 500) {
    const batch = uniqueTokens.slice(i, i + 500);
    const response = await messaging.sendEachForMulticast({
      tokens: batch,
      data: {
        title,
        body,
        tag,
        url: targetUrl
      },
      android: {
        priority: 'high'
      },
      webpush: {
        headers: {
          Urgency: 'high',
          TTL: '86400'
        },
        notification: {
          title,
          body,
          icon: 'https://tastyandcomfort.github.io/news/icon-v2-192.png',
          badge: 'https://tastyandcomfort.github.io/news/icon-v2-192.png',
          tag,
          renotify: true,
          requireInteraction: true,
          silent: false,
          vibrate: [300, 150, 300],
          data: { url: targetUrl }
        },
        fcmOptions: {
          link: targetUrl
        }
      }
    });

    totalSuccess += response.successCount;
    totalFailure += response.failureCount;

    response.responses.forEach((resp, idx) => {
      const code = resp.error?.code;
      if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
        const badToken = batch[idx];
        for (const docId of (tokenToDocIds.get(badToken) || [])) {
          staleDocIds.push(docId);
        }
      }
    });
  }

  if (staleDocIds.length > 0) {
    await Promise.allSettled(staleDocIds.map((id) => db.collection('fcm_tokens').doc(id).delete()));
    console.log(`Cleaned up ${staleDocIds.length} expired token doc(s).`);
  }

  if (totalSuccess > 0 || totalFailure === 0) {
    await stateRef.set({
      lastNotifiedId: latest.id,
      lastTitle: latest.title,
      delivered: totalSuccess,
      failed: totalFailure,
      notifiedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  }

  console.log(`Bulletin Broadcast Result: Delivered: ${totalSuccess}, Failed: ${totalFailure}`);
}

sendBulletinNotification().catch((err) => {
  console.error('Bulletin broadcast failed:', err);
  process.exit(1);
});
