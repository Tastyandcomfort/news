// corporate/approve-case-issue.js — Parses approved GitHub Issue Form and prepends into corporate/corporate.json
const fs = require('node:fs/promises');
const path = require('node:path');

const DATA_PATH = path.resolve(process.cwd(), 'corporate', 'corporate.json');

function parseIssueForm(markdown) {
  const fields = {};
  const parts = String(markdown || '').split(/^###\s+/m);
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const nlIdx = trimmed.indexOf('\n');
    if (nlIdx === -1) continue;
    const heading = trimmed.slice(0, nlIdx).trim().toLowerCase();
    let value = trimmed.slice(nlIdx + 1).trim();
    if (/^_no response_$/i.test(value)) value = '';
    fields[heading] = value;
  }
  return fields;
}

function pick(fields, keyPart, fallback = '') {
  for (const [k, v] of Object.entries(fields)) {
    if (k.includes(keyPart)) return v || fallback;
  }
  return fallback;
}

function nextTcId(records) {
  const year = new Date().getUTCFullYear();
  let maxNum = 0;
  for (const r of records) {
    const m = String(r.id || '').match(/^TC-\d{4}-(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `TC-${year}-${String(maxNum + 1).padStart(3, '0')}`;
}

async function main() {
  const issueBody = process.env.ISSUE_BODY || '';
  if (!issueBody.trim()) throw new Error('ISSUE_BODY is empty');

  const fields = parseIssueForm(issueBody);

  let records = [];
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) records = parsed;
  } catch {}

  const companyName = pick(fields, 'company name');
  const caseDateRaw = pick(fields, 'case date');
  const caseDate = /^\d{4}-\d{2}-\d{2}$/.test(caseDateRaw)
    ? caseDateRaw
    : new Date().toISOString().slice(0, 10);

  if (!companyName) {
    throw new Error('Could not parse Company Name from issue body');
  }

  const newEntry = {
    id: nextTcId(records),
    company_name: companyName,
    employee_name: pick(fields, 'employee name', 'Anonymous / Redacted'),
    case_date: caseDate,
    category: pick(fields, 'category', 'Retaliation'),
    verification_status: pick(fields, 'verification status', 'UNVERIFIED ALLEGATION'),
    record_stage: pick(fields, 'record stage', 'Employee Document / Pre-Filing Record'),
    unlawful_act: pick(fields, 'unlawful act', 'Submitted Corporate Record'),
    summary: pick(fields, 'summary', ''),
    source_name: pick(fields, 'source name', 'Submitted Tip'),
    source_url: pick(fields, 'source url', 'https://tastyandcomfort.github.io/news/'),
    pdf_url: pick(fields, 'pdf url', ''),
    company_response: pick(fields, 'company response', 'Pending / Right-of-reply open')
  };

  records.unshift(newEntry);
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(records, null, 2) + '\n', 'utf8');

  console.log(`APPROVED_ID=${newEntry.id}`);
  if (process.env.GITHUB_OUTPUT) {
    await fs.appendFile(process.env.GITHUB_OUTPUT, `approved_id=${newEntry.id}\ncompany_name=${newEntry.company_name}\n`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
