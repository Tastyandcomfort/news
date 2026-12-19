// sync-jobs.js — Syncs manual-jobs.json + Remotive IT Jobs & Auto-Deletes Inactive Jobs
const fs = require('node:fs');
const path = require('node:path');
const admin = require('firebase-admin');

// 1. Initialize Firebase Admin SDK
if (!admin.apps.length) {
  const serviceAccountRaw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!serviceAccountRaw) {
    console.error('Missing FIREBASE_SERVICE_ACCOUNT secret.');
    process.exit(1);
  }
  const serviceAccount = JSON.parse(serviceAccountRaw);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const db = admin.firestore();
const messaging = admin.messaging();

function todayIsoIST() {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

// 2. Load Manual Jobs from manual-jobs.json
function loadManualJobs(todayIso) {
  const filePath = path.resolve(process.cwd(), 'manual-jobs.json');
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.jobs) ? parsed.jobs : []);
    return list
      .filter(j => {
        if (!j || !j.id || !j.title) return false;
        const isActive = !j.status || String(j.status).toLowerCase() === 'active';
        const notExpired = !j.expiresAt || String(j.expiresAt) >= todayIso;
        return isActive && notExpired;
      })
      .map(j => ({
        id: String(j.id).trim(),
        title: j.title,
        company: j.company || 'Verified Employer',
        location: j.location || 'Telangana / India',
        sector: j.sector || 'freshers',
        type: j.type || 'Full-time',
        eligibility: j.eligibility || 'Any Graduate / 10+2',
        salary: j.salary || 'As per company norms',
        contact: j.contact || 'Apply via Portal',
        applyUrl: j.applyUrl || 'https://www.ncs.gov.in',
        date: j.date || 'Active',
        expiresAt: j.expiresAt || '',
        profile: j.profile || j.description || '',
        source: 'manual',
        postedAt: new Date(j.postedAt || Date.now())
      }));
  } catch (err) {
    console.warn('Could not read manual-jobs.json:', err.message);
    return [];
  }
}

// 3. Fetch fresh tech jobs from Remotive
async function fetchRemotiveJobs() {
  const jobs = [];
  let fetchedOk = false;
  try {
    const res = await fetch('https://remotive.com/api/remote-jobs?limit=8', {
      signal: AbortSignal.timeout(7000)
    });
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.jobs)) {
        fetchedOk = true;
        data.jobs.forEach(j => {
          const cleanProfile = String(j.description || '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/gi, '&')
  .replace(/&#0*39;|&rsquo;|&lsquo;/gi, "'")
  .replace(/&quot;/gi, '"')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, 800);
          jobs.push({
            id: `tech-${j.id}`,
            title: j.title || 'Software Specialist',
            company: j.company_name || 'Tech Enterprise',
            location: j.candidate_required_location || 'Remote / Pan-India',
            sector: 'it',
            type: 'Full-time',
            eligibility: 'B.Tech / BCA / Graduate',
            salary: j.salary || 'Competitive Pay Scale',
            contact: 'Online Application Portal',
            applyUrl: j.url || 'https://www.ncs.gov.in',
            date: 'Live Today',
            expiresAt: '',
            profile: cleanProfile,
            source: 'remotive',
            postedAt: new Date(j.publication_date || Date.now())
          });
        });
      }
    }
  } catch (err) {
    console.warn('Tech API fetch skipped:', err.message);
  }
  return { jobs, fetchedOk };
}

// 4. Save Active Jobs, Update Edits, Delete Inactive Jobs & Notify Subscribers
async function syncJobsPipeline() {
  const todayIso = todayIsoIST();
  console.log(`Starting job sync (${todayIso} IST)...`);

  const manualJobs = loadManualJobs(todayIso);
  const { jobs: techJobs, fetchedOk: remotiveOk } = await fetchRemotiveJobs();
  const activeJobs = [...manualJobs, ...techJobs];

  const activeManualIds = new Set(manualJobs.map(j => j.id));
  const activeTechIds = new Set(techJobs.map(j => j.id));

  let newlyAddedJob = null;

  // Upsert all active jobs (creates new ones & updates any edits to existing ones)
  for (const job of activeJobs) {
    const docRef = db.collection('live_jobs').doc(job.id);
    const existing = await docRef.get();

    if (!existing.exists) {
      await docRef.set({
        ...job,
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date()
      });
      if (!newlyAddedJob) newlyAddedJob = job;
      console.log(`[NEW JOB SAVED]: ${job.title} at ${job.company}`);
    } else {
      await docRef.set({
        ...job,
        status: 'active',
        updatedAt: new Date()
      }, { merge: true });
    }
  }

  // Auto-delete any inactive, expired, or removed jobs from Firestore
  const allSnap = await db.collection('live_jobs').get();
  let deletedCount = 0;

  for (const doc of allSnap.docs) {
    const data = doc.data() || {};
    const isTech = doc.id.startsWith('tech-') || data.source === 'remotive';
    const statusInactive = Boolean(data.status && String(data.status).toLowerCase() !== 'active');
    const isExpired = Boolean(data.expiresAt && String(data.expiresAt) < todayIso);
    const removedManual = !isTech && !activeManualIds.has(doc.id);
    const staleTech = isTech && remotiveOk && !activeTechIds.has(doc.id);

    if (statusInactive || isExpired || removedManual || staleTech) {
      await doc.ref.delete();
      deletedCount++;
      console.log(`[DELETED INACTIVE JOB]: ${doc.id} (${data.title || 'Unknown'})`);
    }
  }

  console.log(`Sync complete. Active: ${activeJobs.length}, Deleted inactive: ${deletedCount}`);

  if (newlyAddedJob) {
    console.log(`Broadcasting push alert for new job: "${newlyAddedJob.title}"`);
    await notifyJobSubscribers(newlyAddedJob);
  }
}

// 5. Send Notification to Job Subscribers
async function notifyJobSubscribers(job) {
  const tokensSnapshot = await db.collection('fcm_tokens').get();
  if (tokensSnapshot.empty) return;

  const targetTokens = [];
  tokensSnapshot.docs.forEach(doc => {
    const data = doc.data() || {};
    const token = data.token || doc.id;
    const wantsJobs = data.topics ? data.topics.jobs !== false : true;
    if (wantsJobs && token && typeof token === 'string' && token.length > 20) {
      targetTokens.push(token);
    }
  });

  const uniqueTokens = [...new Set(targetTokens)];
  if (uniqueTokens.length === 0) return;

  const title = 'T&C Jobs • New Opening Alert';
  const body = `${job.title} at ${job.company} (${job.location}) • ${job.eligibility}`;

  await messaging.sendEachForMulticast({
    tokens: uniqueTokens,
    data: {
      title,
      body,
      url: 'https://tastyandcomfort.github.io/news/'
    },
    android: { priority: 'high' },
    webpush: {
      headers: { Urgency: 'high', TTL: '86400' },
      notification: {
        title,
        body,
        icon: 'https://tastyandcomfort.github.io/news/icon-v2-192.png',
        badge: 'https://tastyandcomfort.github.io/news/icon-v2-192.png',
        tag: 'tc-job-alert',
        renotify: true,
        requireInteraction: true,
        silent: false,
        vibrate: [300, 150, 300]
      },
      fcmOptions: {
        link: 'https://tastyandcomfort.github.io/news/'
      }
    }
  });

  console.log(`Job alert sent to ${uniqueTokens.length} subscriber(s).`);
}

syncJobsPipeline().catch(err => {
  console.error('Fatal job sync error:', err);
  process.exit(1);
});
