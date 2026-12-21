import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = (path) =>
  readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const js = (raw) =>
  ts.transpileModule(raw, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
const daily = {};
new Function('exports', js(source('src/lib/partnerDailyWork.ts')))(daily);
const { checkCall, ownership, reviewTiming, vacancyAdvice, placementStatus } =
  daily;
const now = Date.parse('2026-12-21T10:00:00Z');
test('Only explicit availability allows a vacancy-only applicant to be labelled unassigned', () => {
  const app = { scope: 'vacancy' };
  assert.equal(ownership(app), 'Ownership not confirmed');
  assert.equal(ownership({ ...app, ownership: 'unassigned' }), 'Unassigned');
  assert.equal(
    ownership({ ...app, ownership: 'unassigned', accessPending: true }),
    'Awaiting access approval',
  );
  assert.equal(
    ownership({ ...app, ownership: 'other', accessPending: true }),
    'Handled by another partner',
  );
  assert.equal(
    ownership({ scope: 'candidate_and_vacancy' }),
    'Assigned to you',
  );
  assert.equal(ownership({ scope: 'client_submission' }), null);
});
test('Callback requires future time and evidence is specific to a vacancy', () => {
  assert.equal(Object.keys(daily.outcomes).length, 6);
  assert.match(checkCall('call_back', 'j', '', '', now), /time/);
  for (const when of [
    'invalid',
    '2026-12-21T10:00:00Z',
    '2026-12-19T10:00:00Z',
  ])
    assert.match(checkCall('call_back', 'j', '', when, now), /future/);
  assert.equal(
    checkCall('call_back', 'j', '', '2026-12-21T10:05:00Z', now),
    '',
  );
  for (const outcome of ['qualified', 'unsuitable']) {
    assert.match(checkCall(outcome, '', 'Evidence', '', now), /vacancy/);
    assert.match(checkCall(outcome, 'j', '  ', '', now), /evidence/);
    assert.equal(checkCall(outcome, 'j', 'Evidence', '', now), '');
  }
  assert.equal(checkCall('no_answer', '', '', '', now), '');
});
test('Review duration uses submission time even if someone edited the record', () => {
  const updated_at = '2026-12-21T09:00:00Z';
  assert.match(reviewTiming({ updated_at }, now), /^Last updated /);
  assert.match(
    reviewTiming({ updated_at, recommended_at: '2026-12-19T09:00:00Z' }, now),
    /2 days waiting/,
  );
  assert.match(reviewTiming({}, now), /unavailable/);
});
test('Paused jobs and missing stats never encourage sourcing', () => {
  assert.match(
    vacancyAdvice({ status: 'paused' }, { received: 4 }),
    /unavailable/,
  );
  assert.match(vacancyAdvice({}, null), /Check/);
  assert.match(vacancyAdvice({}, { received: 1, interviews: 1 }), /incoming/);
  assert.match(
    vacancyAdvice({}, { received: 0, in_progress: 4, interviews: 1 }),
    /interview/,
  );
});
test('Commission status distinguishes receiving the fee from paying the partner', () => {
  const p = { id: 'p', invoice_status: 'paid' };
  const entries = [
    { placement_id: 'other', status: 'paid' },
    { placement_id: 'p', status: 'void' },
  ];
  assert.match(placementStatus(p, entries), /reconciliation/);
  assert.match(
    placementStatus({ ...p, invoice_status: 'part_paid' }, entries),
    /client payment/,
  );
  entries.push({ placement_id: 'p', status: 'paid' });
  assert.equal(placementStatus(p, entries), 'Paid');
  entries.push({ placement_id: 'p', status: 'approved' });
  assert.match(placementStatus(p, entries), /payout/);
  entries.push({ placement_id: 'p', status: 'accrued' });
  assert.match(placementStatus(p, entries), /approval/);
  assert.match(
    placementStatus({ ...p, invoice_status: 'void' }, entries),
    /void/,
  );
});

test('The preview ledger uses a fractional rate and reconciles with the sample receipt', async () => {
  const mock = {};
  new Function('exports', 'require', js(source('scripts/partner-preview/sample.ts')))(
    mock,
    () => daily,
  );
  const { data } = await mock.supabase.from('partner_commissions').select('*');
  assert.ok(data.length);
  for (const row of data) {
    assert.equal(row.eligible_fee_received * row.rate, row.amount);
  }
});
