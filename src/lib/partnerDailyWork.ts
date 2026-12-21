export const outcomes = {
  no_answer: 'No answer',
  interested: 'Interested',
  call_back: 'Call back',
  not_interested: 'Not interested',
  qualified: 'Qualified',
  unsuitable: 'Unsuitable',
} as const;
export type Outcome = keyof typeof outcomes;
export function checkCall(
  outcome: Outcome | '',
  job: string,
  notes: string,
  when: string,
  now = Date.now(),
) {
  if (!outcome) return 'Choose what happened on the call.';
  if (['qualified', 'unsuitable'].includes(outcome) && (!job || !notes.trim()))
    return 'Choose a vacancy and record the evidence for this outcome.';
  if (outcome === 'call_back' && !when) return 'Choose a callback time.';
  if (when && (!Number.isFinite(Date.parse(when)) || Date.parse(when) <= now))
    return 'Choose a future callback time.';
  return '';
}
export function ownership(a: {
  scope: string;
  ownership?: string;
  accessPending?: boolean;
}) {
  if (a.scope === 'client_submission') return null;
  if (['candidate_and_vacancy', 'candidate'].includes(a.scope))
    return 'Assigned to you';
  if (a.ownership === 'other') return 'Handled by another partner';
  if (a.accessPending) return 'Awaiting access approval';
  return a.ownership === 'unassigned'
    ? 'Unassigned'
    : 'Ownership not confirmed';
}
export function reviewTiming(
  row: { recommended_at?: string; updated_at?: string },
  now = Date.now(),
) {
  const stamp = row.recommended_at || row.updated_at;
  if (!stamp || !Number.isFinite(Date.parse(stamp)))
    return 'Submission time unavailable';
  const at = new Date(stamp).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  if (!row.recommended_at) return 'Last updated ' + at;
  const hours = Math.max(0, Math.floor((now - Date.parse(stamp)) / 3600000));
  const days = Math.floor(hours / 24);
  return (
    'Submitted ' +
    at +
    ' · ' +
    (days
      ? days + ' day' + (days === 1 ? '' : 's')
      : hours
        ? hours + ' hour' + (hours === 1 ? '' : 's')
        : 'Under one hour') +
    ' waiting'
  );
}
export function vacancyAdvice(job: any, brief: any) {
  if (['closed', 'paused'].includes(job.status))
    return 'Sourcing is unavailable';
  if (!brief) return 'Check vacancy coverage';
  if (brief.received > 0) return 'Review incoming applications first';
  if (brief.interviews > 0) return 'Check interview progress before sourcing';
  if (brief.in_progress > 0)
    return 'Follow up with candidates already in progress';
  return brief.in_progress === 0
    ? 'No active candidates in the pipeline'
    : 'Review the vacancy brief';
}
export function placementStatus(placement: any, entries: any[]) {
  const rows = entries.filter(
    (e) => e.placement_id === placement.id && e.status !== 'void',
  );
  if (placement.invoice_status === 'void')
    return 'Invoice void · check with management';
  if (rows.some((e) => e.status === 'accrued'))
    return 'Awaiting commission approval';
  if (rows.some((e) => e.status === 'approved'))
    return 'Approved · awaiting payout';
  if (rows.length && rows.every((e) => e.status === 'paid')) return 'Paid';
  if (placement.invoice_status === 'paid')
    return 'Fee received · awaiting reconciliation';
  if (['sent', 'part_paid', 'overdue'].includes(placement.invoice_status))
    return 'Awaiting client payment';
  return 'Placement recorded · check invoice status';
}
