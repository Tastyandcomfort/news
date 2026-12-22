// api/quakes.js — Merged India All-Magnitudes (NCS + EMSC + USGS) & Global M4.5+ Feed
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/html;q=0.9, */*;q=0.8'
};

function isIndiaRegion(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= 6 && lat <= 37.5 && lon >= 68 && lon <= 98;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchWithTimeout(url, timeoutMs = 5500) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: HEADERS, redirect: 'follow', signal: c.signal });
    if (!r.ok) return null;
    return r;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function stripTags(s) {
  return String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim();
}

async function fetchNcsIndia(cutoffMs) {
  const out = [];
  const res = await fetchWithTimeout('https://riseq.seismo.gov.in/riseq/earthquake', 6000);
  if (!res) return out;

  try {
    const html = await res.text();
    const rows = html.match(/<tr[\s>][\s\S]*?<\/tr>/gi) || [];
    for (const row of rows) {
      const cells = (row.match(/<td[\s>][\s\S]*?<\/td>/gi) || []).map(stripTags);
      if (cells.length < 6) continue;

      // NCS Table columns: Origin Time, Lat, Long, Depth, Magnitude, Region, Location
      const timeMatch = cells[0].match(/(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})/);
      if (!timeMatch) continue;

      const ts = Date.parse(`${timeMatch[1]}T${timeMatch[2]}+05:30`);
      const lat = parseFloat(cells[1]);
      const lon = parseFloat(cells[2]);
      const depth = Math.abs(parseFloat(cells[3])) || 10;
      const mag = parseFloat(cells[4]);
      const region = cells[5] || '';
      const location = cells[6] || region || 'India Region';

      if (!Number.isFinite(ts) || ts < cutoffMs) continue;
      if (!isIndiaRegion(lat, lon) || !Number.isFinite(mag)) continue;

      const place = (location && region && !location.toLowerCase().includes(region.toLowerCase()))
        ? `${region} (${location})`
        : (location || region);

      out.push({
        type: 'Feature',
        properties: {
          mag: Number(mag.toFixed(1)),
          place,
          time: ts,
          source: 'NCS India',
          isIndia: true
        },
        geometry: {
          type: 'Point',
          coordinates: [lon, lat, depth]
        }
      });
    }
  } catch {}
  return out;
}

async function fetchEmscIndia(cutoffMs) {
  const isoStart = new Date(cutoffMs).toISOString().slice(0, 19);
  const url = `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&minlat=6&maxlat=37.5&minlon=68&maxlon=98&starttime=${encodeURIComponent(isoStart)}&limit=60`;
  const res = await fetchWithTimeout(url, 5500);
  if (!res) return [];

  try {
    const data = await res.json();
    const feats = Array.isArray(data?.features) ? data.features : [];
    return feats.map(f => {
      const [lon, lat, depth] = f.geometry?.coordinates || [0, 0, 10];
      const mag = parseFloat(f.properties?.mag);
      const ts = Date.parse(f.properties?.time || '');
      if (!Number.isFinite(mag) || !Number.isFinite(ts) || !isIndiaRegion(lat, lon)) return null;
      return {
        type: 'Feature',
        properties: {
          mag: Number(mag.toFixed(1)),
          place: f.properties?.flynn_region || 'India Region',
          time: ts,
          source: 'EMSC',
          isIndia: true
        },
        geometry: {
          type: 'Point',
          coordinates: [lon, lat, Math.abs(Number(depth) || 10)]
        }
      };
    }).filter(Boolean);
  } catch {
    return [];
  }
}

async function fetchUsgsAll(cutoffMs) {
  const res = await fetchWithTimeout('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson', 5500);
  if (!res) return [];

  try {
    const data = await res.json();
    const feats = Array.isArray(data?.features) ? data.features : [];
    return feats.map(f => {
      const [lon, lat, depth] = f.geometry?.coordinates || [0, 0, 10];
      const mag = Number(f.properties?.mag || 0);
      const ts = Number(f.properties?.time || 0);
      const inIndia = isIndiaRegion(lat, lon);

      // Keep ALL tiny quakes in India; keep M4.5+ for rest of the world
      if (!inIndia && mag < 4.5) return null;
      if (ts < cutoffMs) return null;

      return {
        type: 'Feature',
        properties: {
          mag: Number(mag.toFixed(1)),
          place: f.properties?.place || 'Unknown region',
          time: ts,
          source: 'USGS',
          isIndia: inIndia
        },
        geometry: {
          type: 'Point',
          coordinates: [lon, lat, Math.abs(Number(depth) || 10)]
        }
      };
    }).filter(Boolean);
  } catch {
    return [];
  }
}

function mergeDeduplicate(ncsList, usgsList, emscList) {
  const combined = [...ncsList, ...usgsList, ...emscList];
  const kept = [];

  for (const item of combined) {
    const [lon1, lat1] = item.geometry.coordinates;
    const t1 = item.properties.time;
    const m1 = item.properties.mag;

    const dup = kept.some(k => {
      const [lon2, lat2] = k.geometry.coordinates;
      const dt = Math.abs(t1 - k.properties.time);
      const dm = Math.abs(m1 - k.properties.mag);
      if (dt > 120000 || dm > 0.7) return false;
      return haversineKm(lat1, lon1, lat2, lon2) <= 45;
    });
    if (!dup) kept.push(item);
  }

  kept.sort((a, b) => (b.properties.time || 0) - (a.properties.time || 0));
  return kept;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 's-maxage=180, stale-while-revalidate=300');

  const cutoffMs = Date.now() - 24 * 3600 * 1000;
  const [ncs, usgs, emsc] = await Promise.all([
    fetchNcsIndia(cutoffMs),
    fetchUsgsAll(cutoffMs),
    fetchEmscIndia(cutoffMs)
  ]);

  const features = mergeDeduplicate(ncs, usgs, emsc);
  const indiaCount = features.filter(f => f.properties.isIndia).length;

  return res.status(200).json({
    type: 'FeatureCollection',
    metadata: {
      count: features.length,
      indiaCount,
      ncsCount: ncs.length,
      generated: Date.now()
    },
    features
  });
}
