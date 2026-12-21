// Fictional records, held only in memory. No storage, transport or authenticated user.
import { outcomes } from '../../src/lib/partnerDailyWork';
const iso = (days = 0) => new Date(Date.now() + days * 86400000).toISOString();
const partner = 'sample-partner';
const clients = [
  {
    id: 'c1',
    company_name: 'Pennine Freight (Sample)',
    contact_name: 'Lee Jones',
    status: 'active',
    call_status: 'interested',
    created_at: iso(-30),
  },
  {
    id: 'c2',
    company_name: 'Bridge Works (Sample)',
    contact_name: 'Sam West',
    status: 'active',
    call_status: 'interested',
    created_at: iso(-20),
  },
];
const jobs = [
  {
    title: 'Class 1 HGV Driver · 2 positions',
    location: 'Manchester',
    salary_min: 44000,
    salary_max: 48000,
    description:
      'Depot-to-depot runs across the North West. Weekday starts between 6am and 8am.',
    requirements:
      'Full category C+E licence, Driver CPC and digital tachograph card.',
  },
  {
    title: 'Maintenance Engineer',
    location: 'Leeds',
    salary_min: 40000,
    salary_max: 46000,
    description:
      'Maintain the production line on a rotating early and late shift.',
    requirements:
      'Electrical fault finding and experience with planned maintenance.',
  },
].map((j, i) => ({
  ...j,
  id: 'j' + (i + 1),
  client_id: clients[i].id,
  status: 'published',
  partner_sourcing_state: 'published',
  employment_type: 'full_time',
  created_at: iso(-7),
}));
const candidates = [
  {
    full_name: 'Alex Morgan',
    email: 'alex@example.invalid',
    phone: '07700900001',
    location: 'Manchester',
    stage: 'screening',
    next_action: 'Confirm availability for weekday starts',
  },
  {
    full_name: 'Robin Ellis',
    email: 'robin@example.invalid',
    location: 'Leeds',
    stage: 'screening',
    next_action: 'Await management decision',
  },
  {
    full_name: 'Jordan Lane',
    email: 'jordan@example.invalid',
    location: 'Bradford',
    stage: 'screening',
    next_action: 'Prepare a candidate pack',
    recruiter_summary:
      'Five years maintaining packaging lines. Confirmed availability for both shifts.',
  },
  { full_name: 'Casey Park', location: 'Manchester', stage: 'placed' },
  { full_name: 'Taylor Reed', location: 'Leeds', stage: 'placed' },
].map((c, i) => ({
  ...c,
  id: 'ca' + (i + 1),
  created_at: iso(-8),
  resume_path: i ? 'sample.pdf' : null,
  work_seeker_terms_agreed_at: i ? iso(-5) : null,
}));
const pipeline = candidates
  .slice(0, 3)
  .map((c, i) => ({
    id: 'p' + i,
    candidate_id: c.id,
    job_id: i ? 'j2' : 'j1',
    stage: i ? 'recommended' : 'screening',
    manager_status: ['none', 'pending', 'approved'][i],
    recommended_at: i ? iso(-2) : null,
    reviewed_at: i === 2 ? iso(-1) : null,
    manager_notes:
      i === 2 ? 'Include confirmed shift availability in the summary.' : null,
    created_at: iso(-6),
    updated_at: iso(-1),
  }));
const applications: any[] = [
  ...candidates.slice(0, 3),
  { id: 'ca6', full_name: 'Drew Quinn' },
  { id: 'ca7', full_name: 'Mia Woods' },
].map((candidate, i) => {
  const idx = i === 1 || i === 2 ? 1 : 0;
  return {
    id: 'a' + i,
    candidate,
    job: { ...jobs[idx], client: clients[idx] },
    candidate_id: candidate.id,
    job_id: jobs[idx].id,
    status: i >= 3 ? 'received' : 'screening',
    scope: i >= 3 ? 'vacancy' : 'candidate_and_vacancy',
    ownership: i === 3 ? 'unassigned' : i === 4 ? 'other' : 'mine',
    source: 'website',
    submitted_at: iso(-i - 1),
  };
});
const tasks: any[] = [
  {
    id: 't1',
    title: 'Confirm the engineer’s shift pattern with Bridge Works',
    client_id: 'c2',
    task_type: 'follow_up',
    status: 'open',
    priority: 'high',
    due_at: iso(-0.05),
    created_at: iso(-1),
  },
];
const events: any[] = [
  {
    id: 'e1',
    candidate_id: 'ca1',
    job_id: 'j1',
    event_type: 'email',
    channel: 'email',
    direction: 'inbound',
    subject: 'Start times',
    summary: 'Available for a call after 3pm to discuss early shifts.',
    occurred_at: iso(-0.2),
    created_at: iso(-0.2),
  },
];
const placements = jobs.map((j, i) => ({
  id: 'hire' + i,
  job_id: j.id,
  client_id: j.client_id,
  candidate_id: candidates[i + 3].id,
  fee_amount: i ? 6000 : 6750,
  currency: 'GBP',
  invoice_status: i ? 'paid' : 'sent',
  start_date: iso(i ? -38 : -4).slice(0, 10),
  guarantee_end: iso(i ? 46 : 80).slice(0, 10),
  created_at: iso(-38),
}));
const tables: Record<string, any[]> = {
  clients,
  jobs,
  candidates,
  placements,
  partner_candidate_pipeline: pipeline,
  partner_tasks: tasks,
  partner_candidate_access_requests: [],
  partner_profiles: [
    {
      user_id: partner,
      display_name: 'Sample partner',
      specialism: 'hybrid',
      active: true,
    },
  ],
  partner_agreements: [
    {
      id: 'agreement',
      status: 'accepted',
      partner_id: partner,
      commission_model: 'split_15_15',
      client_commission_percent: 15,
      candidate_commission_percent: 15,
    },
  ],
  partner_commissions: [
    {
      id: 'payment',
      placement_id: 'hire1',
      partner_user_id: partner,
      status: 'paid',
      commission_component: 'candidate',
      eligible_fee_received: 6000,
      amount: 900,
      rate: 0.15,
      paid_at: iso(-5),
      created_at: iso(-10),
    },
  ],
  partner_attributions: placements.map((p) => ({
    placement_id: p.id,
    partner_id: partner,
    attribution_type: 'candidate_commission_owner',
    status: 'active',
  })),
};
const ok = (data: any) => ({ data, error: null });
const unavailable = () => ({
  data: null,
  error: {
    message: 'This action needs the signed-in ATS. No live changes were made.',
  },
});
function from(table: string) {
  let rows = [...(tables[table] || [])],
    single = false,
    change: any,
    blocked = false;
  const chain = {
    select() {
      return chain;
    },
    order() {
      return chain;
    },
    limit(n: number) {
      rows = rows.slice(0, n);
      return chain;
    },
    eq(k: string, v: any) {
      rows = rows.filter((x) => x[k] === v);
      return chain;
    },
    in(k: string, v: any[]) {
      rows = rows.filter((x) => v.includes(x[k]));
      return chain;
    },
    is(k: string, v: any) {
      rows = rows.filter((x) => x[k] == v);
      return chain;
    },
    not(k: string, _op: string, v: any) {
      rows = rows.filter((x) => x[k] != v);
      return chain;
    },
    maybeSingle() {
      single = true;
      return chain;
    },
    single() {
      single = true;
      return chain;
    },
    update(value: any) {
      change = value;
      return chain;
    },
    insert() {
      blocked = true;
      return chain;
    },
    delete() {
      blocked = true;
      return chain;
    },
    upsert() {
      blocked = true;
      return chain;
    },
    then(done: any) {
      if (blocked || (change && table !== 'partner_tasks'))
        return done(unavailable());
      if (change) rows.forEach((x) => Object.assign(x, change));
      return done({
        ...ok(structuredClone(single ? rows[0] || null : rows)),
        count: rows.length,
      });
    },
  };
  return chain;
}
const active = (task: any) => ['open', 'in_progress'].includes(task.status);
async function rpc(name: string, p: any = {}) {
  switch (name) {
    case 'partner_is_active':
      return ok(true);
    case 'candidate_requests_inbox':
      return ok({ pending_count: 0, requests: [] });
    case 'partner_chat_unread_count':
      return ok(0);
    case 'partner_client_workspace':
      return ok({ jobs, contacts: [], activities: [], timeline: [] });
    case 'partner_vacancy_briefs':
      return ok(
        jobs.map((j, i) => ({
          job_id: j.id,
          applicants: i ? 2 : 3,
          received: i ? 0 : 2,
          in_progress: i ? 2 : 1,
          interviews: 0,
          employer_update: iso(-1),
          estimate_low: j.salary_min * 0.15 * 0.15,
          estimate_high: j.salary_max * 0.15 * 0.15,
          currency: 'GBP',
        })),
      );
    case 'partner_request_candidate_access': {
      const app = applications.find(
        (a) => a.candidate_id === p.p_candidate && a.ownership === 'unassigned',
      );
      if (!app) return unavailable();
      tables.partner_candidate_access_requests.push({
        candidate_id: p.p_candidate,
        job_id: p.p_job,
        status: 'pending',
      });
      return ok(true);
    }
    case 'partner_log_candidate_call': {
      const match = { candidate_id: p.p_candidate, job_id: p.p_job };
      const candidate = candidates.find((c) => c.id === p.p_candidate);
      if (!candidate) return unavailable();
      if (events.some((e) => e.id === p.p_request)) return ok(p.p_request);
      const previous = tasks.find(
        (t) =>
          t.candidate_callback &&
          t.candidate_id === p.p_candidate &&
          t.job_id === p.p_job &&
          active(t),
      );
      if (p.p_due) {
        if (previous) previous.due_at = p.p_due;
        else
          tasks.push({
            ...match,
            id: 'task-' + p.p_request,
            candidate_callback: true,
            title: 'Call back ' + candidate.full_name,
            task_type: 'call',
            priority: 'normal',
            status: 'open',
            created_at: iso(),
            due_at: p.p_due,
          });
      } else if (
        previous &&
        ['unsuitable', 'not_interested'].includes(p.p_outcome)
      )
        previous.status = 'cancelled';
      const label = outcomes[p.p_outcome as keyof typeof outcomes];
      events.unshift({
        ...match,
        id: p.p_request,
        channel: 'phone',
        direction: 'outbound',
        event_type: 'call',
        subject: 'Call · ' + label,
        summary: p.p_notes || label,
        occurred_at: iso(),
        created_at: iso(),
      });
      return ok(p.p_request);
    }
    default:
      return unavailable();
  }
}
async function invoke(name: string, { body = {} }: any = {}) {
  if (name === 'partner-applications-list')
    return ok({
      applications: applications.map((row) => {
        const last = events.find((x) => x.candidate_id === row.candidate_id);
        return {
          ...row,
          last_contact: last
            ? { channel: last.channel, at: last.occurred_at }
            : null,
          callback_at: tasks.find(
            (t) =>
              active(t) &&
              t.candidate_id === row.candidate_id &&
              t.candidate_callback,
          )?.due_at,
        };
      }),
    });
  if (name === 'partner-work-queue') {
    const actions = tasks
      .filter((t) => active(t) && Date.parse(t.due_at) <= Date.now())
      .map((t) => ({
        ...t,
        key: 'task:' + t.id,
        route: '/dashboard/partner/tasks?task=' + t.id,
        action_label: 'Open task',
      }));
    const waiting = [
      {
        key: 'pipe:review:p1',
        title: 'Robin Ellis · Maintenance Engineer',
        priority: 'normal',
        detail: 'With Vorlen management',
        route: '/dashboard/partner/candidates/ca2',
        action_label: 'View recommendation',
      },
    ];
    return ok({
      summary: { ready_now: actions.length, waiting: 1 },
      actions,
      waiting,
    });
  }
  if (name !== 'partner-candidate-workspace') return unavailable();
  if (body.action === 'calendar')
    return ok({ tasks: tasks.filter(active), interviews: [] });
  const candidate = candidates.find((c) => c.id === body.candidate_id);
  if (!candidate || body.action !== 'get') return unavailable();
  const match = (x: any) => x.candidate_id === candidate.id;
  return ok(
    structuredClone({
      candidate,
      jobs,
      clients,
      pipeline: pipeline.filter(match),
      applications: applications.filter(match),
      qualification_applications: applications
        .filter(match)
        .map((a) => ({ ...a, jobs: a.job })),
      events: events.filter(match),
      tasks: tasks.filter(match),
      placements: placements.filter(match),
      offers: [],
      submissions: [],
      confirmed_introductions: [],
      interviews: [],
    }),
  );
}
const channel = {
  on() {
    return channel;
  },
  subscribe() {
    return channel;
  },
  unsubscribe() {},
};
export const supabase = {
  from,
  rpc,
  functions: { invoke },
  auth: {
    getUser: async () => ok({ user: { id: partner } }),
    getSession: async () => ok({ session: null }),
  },
  channel: () => channel,
  removeChannel: () => {},
};
export const syncPushNotificationSubscription = async () => {};
export const signOut = async () => {};
