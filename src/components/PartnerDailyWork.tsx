import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Clock3, ArrowRight, Check } from 'lucide-react';
import { Badge, Button, Modal } from './Ui';
import { supabase } from '../lib/supabase';
import {
  outcomes,
  checkCall,
  ownership,
  reviewTiming,
  vacancyAdvice,
} from '../lib/partnerDailyWork';
import type { Outcome } from '../lib/partnerDailyWork';
const short = (d: string) =>
  new Date(d).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
export function Ownership({ row }: { row: any }) {
  const label = ownership(row);
  if (!label) return null;
  return (
    <div className="ownership">
      <Badge
        tone={
          label === 'Assigned to you'
            ? 'green'
            : row.ownership === 'other'
              ? 'neutral'
              : 'amber'
        }
      >
        {label}
      </Badge>
      {label === 'Assigned to you' && (
        <>
          <span>
            {row.last_contact
              ? 'Last activity · ' +
                row.last_contact.channel +
                ' · ' +
                short(row.last_contact.at)
              : 'No contact recorded'}
          </span>
          <strong>
            {row.callback_at
              ? 'Call back · ' + short(row.callback_at)
              : row.candidate?.next_action || 'Review application'}
          </strong>
        </>
      )}
      {row.ownership === 'other' && (
        <span>Check with management before making contact.</span>
      )}
    </div>
  );
}
export function ReviewState({ row }: { row: any }) {
  const waiting =
    row.stage === 'recommended' &&
    ['pending', 'none'].includes(row.manager_status || 'none');
  if (!waiting && !row.manager_notes && !row.reviewed_at) return null;
  return (
    <div className="review-state">
      <strong>
        {waiting
          ? 'With Vorlen management'
          : row.manager_status === 'approved'
            ? 'Management approved'
            : 'Management feedback'}
      </strong>
      {waiting ? (
        <span>{reviewTiming(row)}</span>
      ) : (
        row.reviewed_at && <span>Reviewed {short(row.reviewed_at)}</span>
      )}
      {row.manager_notes && <p>{row.manager_notes}</p>}
    </div>
  );
}
export function VacancyBrief({
  job,
  brief,
  canRecruit,
}: {
  job: any;
  brief: any;
  canRecruit: boolean;
}) {
  const openings = job.title?.match(
    /\b(\d+)\s+(?:positions?|openings?|vacancies|vacancy)\b/i,
  )?.[1];
  const required = [job.required_qualifications, job.requirements]
    .flat()
    .filter((v: any) => typeof v === 'string' && v.trim())
    .join(' · ');
  const money = (n: number) =>
    new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: brief.currency || 'GBP',
      maximumFractionDigits: 2,
    }).format(n);
  return (
    <div className="vacancy-priority">
      <strong>{vacancyAdvice(job, brief)}</strong>
      {brief && (
        <div className="job-numbers">
          {canRecruit && (
            <>
              <span>
                <b>{brief.applicants ?? '—'}</b>Applicants
              </span>
              <span>
                <b>{brief.in_progress ?? '—'}</b>In progress
              </span>
            </>
          )}
          <span>
            <b>{brief.interviews ?? '—'}</b>Interviewing
          </span>
        </div>
      )}
      {canRecruit && brief?.received > 0 && (
        <Link
          className="text-link"
          to={
            '/dashboard/partner/applications?job=' +
            encodeURIComponent(job.id) +
            '&status=received'
          }
        >
          {brief.received} received · Review applications{' '}
          <ArrowRight size={13} />
        </Link>
      )}
      <span>Positions · {openings || 'Not specified'} </span>
      <span>
        Last client feedback ·{' '}
        {brief?.employer_update ? short(brief.employer_update) : 'Not recorded'}
      </span>
      {required && (
        <details>
          <summary>Essential requirements</summary>
          <p>{required}</p>
        </details>
      )}
      {brief?.estimate_low != null && brief?.estimate_high != null && (
        <span>
          Estimated delivery share per hire · {money(brief.estimate_low)}
          {Number(brief.estimate_high) !== Number(brief.estimate_low)
            ? ' – ' + money(brief.estimate_high)
            : ''}
          <small>Subject to attribution and qualifying fees received.</small>
        </span>
      )}
    </div>
  );
}
export function LogCandidateCall({
  record,
  selected,
  onClose,
  onSaved,
}: {
  record: any;
  selected: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [job, setJob] = useState(selected),
    [outcome, setOutcome] = useState<Outcome | ''>(''),
    [notes, setNotes] = useState(''),
    [when, setWhen] = useState('');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const pending = useRef(false);
  const attempt = useRef({ key: '', id: '' });
  const optional = ['interested', 'no_answer'].includes(outcome);
  const applicable = record.pipeline
    .map((p: any) => record.jobs.find((j: any) => j.id === p.job_id))
    .filter(Boolean);
  const previous = record.tasks.find(
    (t: any) =>
      t.candidate_callback &&
      (t.job_id || '') === job &&
      ['open', 'in_progress'].includes(t.status),
  );
  const evidence = outcome === 'qualified' || outcome === 'unsuitable';
  const cancels =
    !!previous && ['not_interested', 'unsuitable'].includes(outcome);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pending.current) return;
    const failure = checkCall(outcome, job, notes, when);
    if (failure) return setError(failure);
    const values = {
      p_candidate: record.candidate.id,
      p_job: job || null,
      p_outcome: outcome,
      p_notes: notes.trim(),
      p_due: when ? new Date(when).toISOString() : null,
    };
    const key = JSON.stringify(values);
    if (attempt.current.key !== key)
      attempt.current = { key, id: crypto.randomUUID() };
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const { data, error } = await supabase.rpc('partner_log_candidate_call', {
        ...values,
        p_request: attempt.current.id,
      });
      if (error || data !== attempt.current.id) {
        setError(
          error?.code === 'P0001'
            ? error.message
            : 'Could not confirm the call. Retry with the same details to avoid a duplicate.',
        );
        return;
      }
      onSaved(
        when
          ? 'Call logged · Callback ' + short(when)
          : cancels
            ? 'Call logged · Reminder cancelled'
            : 'Call logged',
      );
    } catch {
      setError('Could not confirm the call. Retry with the same details.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal
      title={'Log call · ' + record.candidate.full_name}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form onSubmit={save} className="call-form">
        {applicable.length > 0 && (
          <label>
            Vacancy
            <select
              value={job}
              disabled={busy}
              onChange={(e) => setJob(e.target.value)}
            >
              <option value="">General conversation</option>
              {applicable.map((j: any) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <fieldset disabled={busy}>
          <legend>What happened?</legend>
          <div className="outcomes">
            {(Object.keys(outcomes) as Outcome[]).map((o) => (
              <button
                type="button"
                key={o}
                aria-pressed={outcome === o}
                onClick={() => {
                  setOutcome(o);
                  setWhen('');
                  setError('');
                }}
              >
                {outcome === o && <Check size={16} />}
                {outcomes[o]}
              </button>
            ))}
          </div>
        </fieldset>
        {previous && (
          <div className="callback-hint">
            <Clock3 size={16} />{' '}
            {cancels
              ? 'Saving cancels the call reminder for '
              : when
                ? 'This will reschedule the reminder for '
                : 'Existing callback · '}
            {short(previous.due_at)}
          </div>
        )}
        {(outcome === 'call_back' || optional) && (
          <label>
            Callback time{optional ? ' (optional)' : ''}
            <input
              type="datetime-local"
              value={when}
              required={!optional}
              disabled={busy}
              onChange={(e) => setWhen(e.target.value)}
            />
            <small>
              Your local time ·{' '}
              {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </small>
          </label>
        )}
        <label>
          {evidence ? 'Role-specific evidence' : 'Notes (optional)'}
          <textarea
            required={evidence}
            value={notes}
            rows={3}
            disabled={busy}
            maxLength={3000}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              evidence
                ? 'What did you establish against the vacancy requirements?'
                : 'What did you agree?'
            }
          />
        </label>
        {evidence && (
          <small>
            This logs your assessment. The screening and approval steps still
            apply.
          </small>
        )}
        {error && (
          <div role="alert" className="notice error">
            {error}
          </div>
        )}
        <div className="button-row">
          <Button type="submit" disabled={busy || !outcome}>
            <Phone size={16} />
            {busy ? 'Saving…' : when ? 'Save call and reminder' : 'Save call'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}
