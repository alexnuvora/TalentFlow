import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  BriefcaseBusiness,
  Users,
  Building2,
  Receipt,
  ClipboardList,
  MessageCircle,
  RefreshCw,
} from 'lucide-react';
import { taskLinks } from '../lib/partnerWorkflow';
import type { WorkspaceAccess } from '../lib/access';
import { Badge, Button } from './Ui';

type Action = {
  key: string;
  title: string;
  priority: string;
  detail?: string;
  due_at?: string;
  route: string;
  action_label?: string;
  job_name?: string;
  client_name?: string;
  approval_status?: string;
};
type Task = {
  id: string;
  title: string;
  status: string;
  due_at?: string;
  description?: string;
  priority: string;
  outreach_channel?: string;
  outreach_enrollment_id?: string;
  candidate_id?: string;
  client_id?: string;
  job_id?: string;
};
type Props = {
  home: boolean;
  access: WorkspaceAccess;
  ready: Action[];
  waiting: Action[];
  scheduled: Action[];
  tasks: Task[];
  approvals: Record<string, string>;
  busy: boolean;
  pendingTerms: boolean;
  retry: () => void;
  send: (task: Task) => void;
  complete: (task: Task) => void;
  children?: React.ReactNode;
  vacancyCount: number;
  clientCount: number;
  personCount: number;
};
const base = '/dashboard/partner';
const roles: Record<string, string> = {
  candidate_sourcer: 'Recruiter',
  b2b_advisor: 'B2B advisor',
  hybrid: 'Hybrid partner',
  lead_closer: 'Lead closer',
};
const date = (s: string) =>
  new Date(s).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
const name = (key: string) =>
  ({
    now: 'Ready now',
    later: 'Scheduled',
    waiting: 'Waiting / blocked',
    closed: 'Completed',
  })[key];
const taskAction = (task: Task): Action => ({
  key: 'task:' + task.id,
  title: task.title,
  due_at: task.due_at,
  priority: task.priority,
  detail: task.description,
  route: base + '/tasks?task=' + encodeURIComponent(task.id),
});
export default function PartnerDesk({
  home,
  access,
  ready,
  waiting,
  scheduled,
  tasks,
  approvals,
  busy,
  pendingTerms,
  retry,
  send,
  complete,
  children,
  vacancyCount,
  clientCount,
  personCount,
}: Props) {
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState('');
  const [limit, setLimit] = useState(20);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const linked = params.get('task');
  const canRecruit = access.partnerCanSourceCandidates;
  const canDeliver = canRecruit || access.partnerCanCloseClients;
  const tasksById = new Map(tasks.map((t) => ['task:' + t.id, t]));
  const groups: Record<string, Action[]> = {
    now: [],
    later: [],
    waiting: [],
    closed: [],
  };
  const seen = new Set<string>();
  const add = (row: Action, blocked = false) => {
    if (seen.has(row.key)) return;
    seen.add(row.key);
    const task = tasksById.get(row.key);
    const closed = task && ['done', 'cancelled'].includes(task.status);
    const pending = task && approvals[task.id];
    const due = task?.due_at || row.due_at;
    const future =
      due &&
      Date.parse(due) > now &&
      (task ||
        row.key.startsWith('client:callback:') ||
        row.key.startsWith('pipe:next:'));
    const section = closed
      ? 'closed'
      : pending || blocked
        ? 'waiting'
        : future
          ? 'later'
          : 'now';
    if (
      row.key.startsWith('client:callback:') &&
      section === 'now' &&
      row.title.startsWith('Scheduled callback · ')
    ) {
      row = {
        ...row,
        title: row.title.replace('Scheduled callback · ', 'Call back '),
        detail: 'Callback is due. Record the outcome and next action.',
        priority: 'urgent',
      };
    }
    groups[section].push(
      task
        ? {
            ...row,
            ...taskAction(task),
            detail: task.description || row.detail,
          }
        : row,
    );
  };
  ready.forEach((row) => add(row));
  waiting.forEach((row) => add(row, true));
  scheduled.forEach((row) => add(row));
  tasks.forEach((t) => add(taskAction(t)));
  groups.later.sort((a, b) => Date.parse(a.due_at!) - Date.parse(b.due_at!));
  const selected = linked
    ? Object.keys(groups).find((key) =>
        groups[key].some((r) => r.key === 'task:' + linked),
      )
    : null;
  const view =
    selected ||
    (['waiting', 'later', 'closed'].includes(params.get('list') || '')
      ? params.get('list')!
      : 'now');
  const items = groups[view].filter(
    (row) =>
      (!linked || row.key === 'task:' + linked) &&
      [row.title, row.detail, row.job_name, row.client_name]
        .join(' ')
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  );
  const setView = (key: string) => {
    setParams(key === 'now' ? {} : { list: key });
    setFilter('');
    setLimit(20);
  };
  return (
    <>
      <div className="page-actions desk-heading">
        <div>
          <div className="eyebrow">
            {roles[access.partnerSpecialism] || 'Partner'} ·{' '}
            {new Date(now).toLocaleDateString('en-GB', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </div>
          <h2>{home ? 'Today' : 'Work queue'}</h2>
        </div>
        <div className="button-row">
          {!home && children}
          <Button variant="ghost" onClick={retry}>
            <RefreshCw size={15} />
            Refresh
          </Button>
        </div>
      </div>
      {pendingTerms && home && (
        <Link className="desk-reminder" to={base + '/profile'}>
          <span>Updated partner agreement ready to review</span>
          <ArrowRight size={17} />
        </Link>
      )}
      <div className={'desk-grid' + (home ? '' : ' queue-only')}>
        <section className="desk-work">
          <div className="desk-filters" aria-label="Filter work">
            {Object.entries(groups)
              .filter(([key]) => !home || key !== 'closed')
              .map(([key, list]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={view === key}
                  onClick={() => setView(key)}
                >
                  <span>{name(key)}</span>
                  <strong>{list.length}</strong>
                </button>
              ))}
          </div>
          <div className="desk-list-title">
            <h3>
              {linked
                ? 'Linked task'
                : view === 'now'
                  ? 'What you should do next'
                  : name(view)}
            </h3>
            {linked ? (
              <Button variant="ghost" onClick={() => setView(view)}>
                Show all
              </Button>
            ) : (
              !home && (
                <input
                  aria-label="Search this list"
                  placeholder="Search this list"
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setLimit(20);
                  }}
                />
              )
            )}
          </div>
          {items.slice(0, home ? 6 : limit).map((row) => {
            const task = tasksById.get(row.key);
            const late =
              view === 'now' && row.due_at && Date.parse(row.due_at) < now;
            const state = task && (approvals[task.id] || row.approval_status);
            const actions = task ? taskLinks(task, access) : [];
            const email =
              task?.outreach_channel === 'email' && task.outreach_enrollment_id;
            return (
              <article
                className="desk-item"
                key={row.key}
                id={task ? 'partner-task-' + task.id : undefined}
              >
                <div>
                  <div className="desk-line">
                    <strong>{row.title}</strong>
                    {late ? (
                      <Badge tone="red">Overdue</Badge>
                    ) : view === 'now' &&
                      ['urgent', 'high'].includes(row.priority) ? (
                      <Badge tone="amber">
                        {row.priority === 'urgent' ? 'Urgent' : 'High priority'}
                      </Badge>
                    ) : null}
                  </div>
                  {row.detail && <p>{row.detail}</p>}
                  {(row.due_at || row.job_name || row.client_name) && (
                    <small>
                      {[
                        row.due_at && date(row.due_at),
                        row.client_name,
                        row.job_name,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  )}
                </div>
                <div className="button-row">
                  {!task || home ? (
                    <Link
                      className="btn ghost"
                      to={row.route || base + '/tasks'}
                    >
                      {task ? 'Open task' : row.action_label || 'Open'}
                      <ArrowRight size={14} />
                    </Link>
                  ) : (
                    <>
                      {actions.map((item) => (
                        <Link
                          key={item.path}
                          className="btn ghost"
                          to={item.path}
                        >
                          {item.text}
                        </Link>
                      ))}
                      {view === 'closed' ? (
                        task.status === 'done' && !email ? (
                          <Button
                            variant="ghost"
                            onClick={() => complete(task)}
                          >
                            Reopen
                          </Button>
                        ) : (
                          <Badge>{task.status}</Badge>
                        )
                      ) : email ? (
                        state ? (
                          <span role="status" className="approval-state">
                            {state === 'sending'
                              ? 'Sending in progress'
                              : state === 'sent'
                                ? 'Sent · check completion with management'
                                : 'Awaiting management approval'}
                          </span>
                        ) : (
                          <Button disabled={busy} onClick={() => send(task)}>
                            Submit email for approval
                          </Button>
                        )
                      ) : (
                        <Button
                          variant="ghost"
                          disabled={busy}
                          onClick={() => complete(task)}
                        >
                          Done
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </article>
            );
          })}
          {!items.length && (
            <div className="desk-empty">
              <strong>
                {linked
                  ? 'This task is no longer available.'
                  : filter
                    ? 'No matches in this list.'
                    : view === 'now'
                      ? 'You’re up to date.'
                      : view === 'later'
                        ? 'No scheduled tasks.'
                        : view === 'waiting'
                          ? 'Nothing is waiting for review.'
                          : 'No completed tasks.'}
              </strong>
              {filter && (
                <Button variant="ghost" onClick={() => setFilter('')}>
                  Clear search
                </Button>
              )}
              {!linked && !filter && view === 'now' && (
                <p>
                  {groups.later.length
                    ? 'Check Scheduled for upcoming work.'
                    : groups.waiting.length
                      ? 'See what’s waiting for a decision.'
                      : 'New assignments and follow-ups will appear here.'}
                </p>
              )}
            </div>
          )}
          {home ? (
            <Link className="desk-all" to={base + '/tasks?list=' + view}>
              View full work queue <ArrowRight size={16} />
            </Link>
          ) : (
            items.length > limit && (
              <Button variant="ghost" onClick={() => setLimit(limit + 20)}>
                Show more · {items.length - limit} remaining
              </Button>
            )
          )}
        </section>
        {home && (
          <nav className="desk-links" aria-label="My workspaces">
            <h3>My work</h3>
            {canDeliver && (
              <Link to={base + '/applications'}>
                <ClipboardList />
                {canRecruit ? 'Applications' : 'Client submissions'}
                <ArrowRight />
              </Link>
            )}
            {canRecruit && (
              <Link to={base + '/candidates'}>
                <Users />
                Candidates<strong>{personCount}</strong>
              </Link>
            )}
            {canDeliver && (
              <Link to={base + '/vacancies'}>
                <BriefcaseBusiness />
                Vacancies<strong>{vacancyCount}</strong>
              </Link>
            )}
            {access.partnerCanDevelopClients && (
              <Link to={base + '/clients'}>
                <Building2 />
                Clients<strong>{clientCount}</strong>
              </Link>
            )}
            {canRecruit && (
              <Link to={base + '/calendar'}>
                <CalendarDays />
                Calendar
                <ArrowRight />
              </Link>
            )}
            <Link to={base + '/earnings'}>
              <Receipt />
              Placements &amp; earnings
              <ArrowRight />
            </Link>
            <Link to={base + '/chat'}>
              <MessageCircle />
              Message Vorlen
              <ArrowRight />
            </Link>
          </nav>
        )}
      </div>
    </>
  );
}
