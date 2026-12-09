// Stable, client-safe public vacancy URLs. Deliberately excludes client/employer names.
// Public locations are reduced to town/region level: street addresses, units, estates and
// postcodes can identify a confidential client, so they never reach a URL or a public page.
const PREMISES = /\b(units?|estate|industrial|business|park|road|street|lane|avenue|drive|close|court|house|building|floor|suite|works|mill|yard|way|trading|site|plot|warehouse|depot|campus)\b/i;
export function publicJobLocation(location) {
  return String(location || '')
    .split(/[,;\n]/)
    .map((part) => part.trim())
    .filter((part) => part && !/\d/.test(part) && !PREMISES.test(part))
    .join(', ');
}
export function publicJobSlug(job) {
  const slugPart = (value, fallback, limit) => String(value || fallback)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, limit)
    .replace(/-+$/g, '') || fallback;
  const title = slugPart(job?.title, 'vacancy', 58);
  const location = slugPart(publicJobLocation(job?.location), '', 28);
  const id = String(job?.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase();
  return [title, location, id].filter(Boolean).join('-');
}
