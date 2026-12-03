export function safeSource(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
export function classifyOpportunity(client, vacancies, now = Date.now()) {
  const signals = vacancies.filter(v => v.client_id === client.id && v.status !== 'removed' && safeSource(v.source_url));
  const fresh = signals.filter(v => {
    const verified = Date.parse(v.last_verified_at || '');
    const expires = Date.parse(v.expires_at || '');
    return v.status === 'verified' && Number.isFinite(verified) && verified <= now && Number.isFinite(expires) && expires > now && expires > verified;
  });
  const blocked = ['do_not_contact','do_not_call','not_interested','wrong_number'].includes(client.call_status) || ['closed','paused'].includes(client.status);
  return {signals, fresh, stage: blocked ? 'excluded' : fresh.length ? 'verified' : signals.length ? 'recheck' : 'research'};
}
export function draftIntroduction(client, vacancy, now = Date.now()) {
  if (classifyOpportunity(client, [vacancy], now).stage !== 'verified') return null;
  const title = String(vacancy.title || '').trim().replace(/[\r\n]+/g, ' ');
  const company = String(client.company_name || '').trim().replace(/[\r\n]+/g, ' ');
  if (!title || !company) return null;
  return {
    subject: 'Recruitment support for ' + title,
    message: 'Hello,\n\nI came across a public vacancy for ' + title + ' at ' + company + ' and wanted to ask whether you are still recruiting for this position.\n\nVorlen is a recruitment agency supporting employers with candidate sourcing and screening. If external recruitment support would be useful, would you be open to a brief conversation?\n\nKind regards,\nVorlen Recruitment\n\nIf you would prefer not to receive further messages from us, please let us know.'
  };
}
