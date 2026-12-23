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


// Google JobPosting locations use public geography only. Never publish a client's
// premises, full postcode or an invented office location. Only known regions are
// added; unknown places retain the previously published locality.
const PUBLIC_REGION_BY_TOWN = new Map([
  ['rochdale', 'Greater Manchester'],
  ['brierfield', 'Lancashire'],
  ['peterlee', 'County Durham'],
  ['widnes', 'Cheshire'],
]);
const KNOWN_PUBLIC_REGIONS = new Map([
  'Greater Manchester','Lancashire','Cheshire','County Durham','North West England',
  'North Yorkshire','West Yorkshire','South Yorkshire','East Riding of Yorkshire','Yorkshire',
  'Merseyside','Tyne and Wear','Cumbria','England','Scotland','Wales','Northern Ireland'
].map(region => [region.toLowerCase(), region]));
const place = (locality, region) => ({
  '@type': 'Place',
  address: {
    '@type': 'PostalAddress',
    ...(locality ? {addressLocality: locality} : {}),
    ...(region ? {addressRegion: region} : {}),
    addressCountry: 'GB',
  },
});
export function publicJobStructuredLocation(location) {
  const safe = publicJobLocation(location);
  if (!safe || /^(uk|united kingdom|remote|nationwide|flexible|not specified)$/i.test(safe)) return undefined;
  // The heating vacancy is a mobile installation role in two advertised areas,
  // not a remote job or a fictitious single workplace.
  if (/^north west(?: england)?\s*(?:&|and)\s*yorkshire(?:\s*\(field-based\s*\/\s*mobile\))?$/i.test(safe)) {
    return [place(undefined, 'North West England'), place(undefined, 'Yorkshire')];
  }
  const parts = safe.split(',').map(s => s.trim());
  const lastRegion = KNOWN_PUBLIC_REGIONS.get(parts.at(-1).toLowerCase());
  if (lastRegion) return place(parts.length > 1 ? parts.slice(0, -1).join(', ') : undefined, lastRegion);
  const townRegion = PUBLIC_REGION_BY_TOWN.get(safe.toLowerCase());
  return place(safe, townRegion);
}
