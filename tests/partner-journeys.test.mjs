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
const workflow = {};
new Function('exports', js(source('src/lib/partnerWorkflow.ts')))(workflow);
const choices = {
  candidates: [{ id: 'first' }, { id: 'second' }],
  jobs: [{ id: 'a' }, { id: 'b' }],
  packs: [{ id: 'p', candidate_id: 'second', job_id: 'b' }],
};
test('links resolve against authorised records and never choose the first available option', () => {
  const lookup = (q) =>
    workflow.resolveTalentLink(new URLSearchParams(q), choices);
  for (const query of [
    'job=missing',
    'candidate=gone&job=b',
    'submission=old',
    'candidate=first&submission=p',
    'job=a&submission=p',
    'candidate=',
  ])
    assert.equal(lookup(query), null);
  for (const q of ['submission=p', 'job=b&candidate=second'])
    assert.deepEqual(lookup(q), { candidate: 'second', job: 'b' });
  assert.deepEqual(lookup(''), { candidate: '', job: '' });
});
test('task links respect role and processing status', () => {
  const task = { candidate_id: 'c', job_id: 'j', client_id: 'employer' };
  const links = (role) => workflow.taskLinks(task, role).map((x) => x.path);
  assert.deepEqual(links({ partnerCanDevelopClients: true }), [
    '/dashboard/partner/clients?client=employer',
  ]);
  assert.deepEqual(links({ partnerCanSourceCandidates: true }), [
    '/dashboard/partner/vacancies?job=j',
  ]);
  assert.equal(
    links({
      partnerCanSourceCandidates: true,
      candidateProcessingActive: true,
    })[0],
    '/dashboard/partner/candidates/c?job=j',
  );
});
test('placement requires an accepted offer, matching application, employer and no existing placement', () => {
  const offer = {
    id: 'o',
    status: 'accepted',
    placement_review_status: 'requested',
    job_id: 'j',
    candidate_id: 'c',
    salary: 42000,
    proposed_start_date: '2027-01-15',
  };
  const convert = (row, apps = [offer], existing = []) =>
    workflow.placementFromOffer(
      row,
      [{ id: 'j', client_id: 'e' }],
      apps,
      existing,
    );
  assert.deepEqual(convert(offer).draft, {
    job_id: 'j',
    candidate_id: 'c',
    client_id: 'e',
    annual_salary: '42000',
    start_date: '2027-01-15',
  });
  assert.ok(convert({ ...offer, status: 'withdrawn' }).error);
  assert.ok(convert(offer, []).error);
  assert.ok(convert(offer, [offer], [offer]).error);
});
// Run the actual handlers with in-memory records. External delivery is an error in these tests.
async function call(name, db, args, missing = '') {
  const src = source('supabase/functions/' + name + '/index.ts').replace(
    /^import .*$/gm,
    '',
  );
  let h;
  const Deno = { serve: (f) => (h = f), env: { get: () => '' } };
  let fake = {
    auth: { getUser: async () => ({ data: { user: { id: 'user' } } }) },
    rpc: async (key) => ({ data: db.capabilities?.[key] ?? true }),
    from(table) {
      let arr = db[table] || [],
        one = false;
      let q = {
        select: () => q,
        eq: () => q,
        not: () => q,
        is: () => q,
        gte: () => q,
        limit: () => q,
        order: () => q,
        in: () => q,
        maybeSingle() {
          one = true;
          return q;
        },
        single() {
          one = true;
          return q;
        },
        insert(obj) {
          db[table] = arr = [{ id: 'approval', ...obj }];
          return q;
        },
        then(resolve) {
          resolve(
            table == missing
              ? { data: null, error: { message: 'Test query failure' } }
              : { data: one ? arr[0] || null : arr },
          );
        },
      };
      return q;
    },
  };
  new Function(
    'Deno',
    'createClient',
    'fetch',
    ts.transpileModule(src, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
      },
    }).outputText,
  )(
    Deno,
    () => fake,
    () => {
      throw new Error('No network in QA');
    },
  );
  let r = await h(
    new Request('https://example.invalid/', {
      method: 'POST',
      headers: { authorization: 'Bearer fixture' },
      body: JSON.stringify(args),
    }),
  );
  return [r.status, await r.json()];
}
const base = () => ({ profiles: [{ role: 'partner', company_id: 'sample' }] });
const queue = (db, fail) => call('partner-work-queue', db, {}, fail);
test('failed reads never return a successful empty queue', async () => {
  for (const tbl of ['partner_tasks', 'partner_assignments', 'candidates']) {
    const [code, result] = await queue(base(), tbl);
    assert.equal(code, 500);
    assert.ok(result.error);
    assert.equal(result.summary, undefined);
  }
});
test('future tasks are scheduled and large queues have no silent cutoff', async () => {
  const tasks = Array.from({ length: 182 }, (_, i) => ({
    id: 't' + i,
    status: 'open',
    title: 'Task ' + i,
    due_at: i < 81 ? '2100-02-03' : '2020-01-01',
  }));
  const [code, r] = await queue({ ...base(), partner_tasks: tasks });
  assert.equal(code, 200);
  assert.equal(r.actions.length, 101);
  assert.equal(r.scheduled.length, 81);
  assert.equal(r.summary.ready_now, r.actions.length);
});
test('inbound applications take priority over sourcing and retain scoped access', async () => {
  const db = {
    ...base(),
    applications: [{ id: 'a1', candidate_id: 'ca', job_id: 'j' }],
    partner_assignments: [{ job_id: 'j' }],
    jobs: [
      {
        id: 'j',
        status: 'published',
        partner_sourcing_state: 'published',
        title: 'Driver',
      },
    ],
    candidates: [{ id: 'ca', full_name: 'Sample Person' }],
  };
  let [, r] = await queue(db);
  assert.deepEqual(
    r.actions.map((a) => a.route),
    ['/dashboard/partner/applications?application=a1'],
  );
  assert.doesNotMatch(JSON.stringify(r), /Sample Person/);
  db.partner_candidate_access_requests = [
    { candidate_id: 'ca', job_id: 'j', status: 'pending' },
  ];
  [, r] = await queue(db);
  assert.equal(r.waiting.length, 1);
  assert.equal(r.actions.length, 0);
  db.partner_assignments = [];
  [, r] = await queue(db);
  assert.equal(r.waiting.length, 0);
  assert.equal(r.actions.length, 0);
});
test('sequence email submission and retries keep the task open pending approval', async () => {
  let db = {
    profiles: [{ role: 'partner', company_id: 'sample' }],
    partner_tasks: [
      {
        id: 'tt1',
        title: 'Employer follow-up',
        status: 'open',
        client_id: 'client',
        outreach_channel: 'email',
        outreach_enrollment_id: 'en1',
      },
    ],
    partner_outreach_enrollments: [
      { id: 'en1', status: 'active', client_id: 'client' },
    ],
    clients: [
      {
        id: 'client',
        email: 'sample@example.invalid',
        email_marketing_assessed_at: '2026-12-08',
        pecr_subscriber_type: 'corporate',
        email_marketing_basis: 'solicited',
        email_marketing_evidence: 'synthetic QA only',
      },
    ],
  };
  for (let pass = 0; pass < 2; pass++) {
    const [code, r] = await call('partner-sequence-email', db, {
      task_id: 'tt1',
    });
    assert.equal(code, 200);
    assert.equal(r.submitted, true);
    assert.equal(!!r.deduplicated, !!pass);
    assert.equal(db.partner_tasks[0].status, 'open');
    assert.equal(db.partner_email_approvals.length, 1);
    assert.match(workflow.approvalMessage(r), /No email has been sent/);
  }
  const [, snapshot] = await queue(db);
  assert.equal(snapshot.waiting[0].approval_status, 'pending');
  assert.equal(workflow.approvalMessage({ ok: true }), null);
});

test('future callbacks and candidate reminders are scheduled, not ready or blocked', async () => {
  const later = '2100-02-03T09:00:00Z';
  const [, r] = await queue({
    ...base(),
    partner_assignments: [
      { client_id: 'cl' },
      { job_id: 'j' },
      { candidate_id: 'ca' },
    ],
    clients: [{ id: 'cl', company_name: 'Example' }],
    jobs: [{ id: 'j', title: 'Driver' }],
    candidates: [{ id: 'ca', full_name: 'Sample' }],
    partner_client_activity: [
      { client_id: 'cl', status: 'call_back', callback_at: later },
    ],
    partner_candidate_pipeline: [
      {
        id: 'p',
        job_id: 'j',
        candidate_id: 'ca',
        stage: 'screening',
        next_action: 'Review',
        next_action_at: later,
      },
    ],
  });
  assert.deepEqual(r.actions, []);
  assert.deepEqual(r.waiting, []);
  assert.deepEqual(r.scheduled.map((x) => x.key).sort(), [
    'client:callback:cl',
    'pipe:next:p',
  ]);
});
test('role changes remove routes for previous assignments and preserve interview context', async () => {
  const db = {
    ...base(),
    partner_assignments: [
      { job_id: 'j', objective: 'Old objective' },
      { candidate_id: 'ca' },
    ],
    jobs: [{ id: 'j', title: 'Driver' }],
    candidates: [{ id: 'ca', full_name: 'Sample' }],
    interviews: [
      {
        id: 'i',
        candidate_id: 'ca',
        job_id: 'j',
        status: 'scheduled',
        scheduled_at: '2100-02-03T09:00:00Z',
      },
    ],
    partner_commercial_handoffs: [{ id: 'h', status: 'submitted' }],
    candidate_submissions: [
      { id: 's', job_id: 'j', candidate_id: 'ca', status: 'submitted' },
    ],
  };
  const [, active] = await queue(db);
  assert.equal(
    active.actions.find((x) => x.key === 'interview:i').route,
    '/dashboard/partner/candidates/ca?job=j#interview-i',
  );
  const [, advisor] = await queue({
    ...db,
    capabilities: {
      partner_can_source_candidates: false,
      partner_can_close_clients: false,
    },
  });
  assert.deepEqual(advisor.actions, []);
  assert.deepEqual(advisor.waiting, []);
});
