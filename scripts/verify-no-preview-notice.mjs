// Fails the build if prerendered production HTML contains the preview-only notices or disabled-form
// states, and warns if a UK postcode appears on a public vacancy page (it can identify a client).
import fs from 'node:fs/promises';
import path from 'node:path';

const dist = path.resolve('dist');
const shells = /^(spa|campaign-share|hgv-campaign-share)\.html$/;
const notices = [/Preview only\./, /Enquiries unavailable/];
const postcode = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/;
const failures = [];
const warnings = [];

for (const entry of await fs.readdir(dist, {recursive: true})) {
  if (!entry.endsWith('.html') || shells.test(entry)) continue;
  const html = await fs.readFile(path.join(dist, entry), 'utf8');
  if (notices.some((pattern) => pattern.test(html))) failures.push(entry);
  if (entry.startsWith('careers' + path.sep) && postcode.test(html.replace(/<script[\s\S]*?<\/script>/g, ''))) warnings.push(entry);
}

for (const entry of warnings) console.warn('Public vacancy page contains a UK postcode (check it does not identify a client): ' + entry);
if (failures.length) {
  console.error('Prerendered HTML contains a preview-only notice:\n  ' + failures.join('\n  '));
  process.exit(1);
}
console.log('Prerender check: no preview-only notices in production HTML.');
