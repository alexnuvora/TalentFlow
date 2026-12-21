type Choice = { id: string };
type Pack = Choice & { candidate_id: string; job_id: string };
type Workspace = { jobs: Choice[]; candidates: Choice[]; packs: Pack[] };

// A stale chat link must never become a different candidate or a different job.
export function resolveTalentLink(
  params: URLSearchParams,
  { jobs, candidates, packs }: Workspace,
) {
  const pack = packs.find((p) => p.id === params.get('submission'));
  const job = params.get('job') ?? pack?.job_id ?? '';
  const candidate = params.get('candidate') ?? pack?.candidate_id ?? '';
  const unavailable =
    (params.has('submission') &&
      (!pack || pack.job_id !== job || pack.candidate_id !== candidate)) ||
    ((params.has('job') || !!pack) && !jobs.some((j) => j.id === job)) ||
    ((params.has('candidate') || !!pack) &&
      !candidates.some((c) => c.id === candidate));
  return unavailable ? null : { job, candidate };
}

export function approvalMessage(
  result: {
    submitted?: boolean;
    deduplicated?: boolean;
    status?: string;
  } | null,
) {
  if (!result?.submitted) return null;
  if (result.status === 'sending')
    return 'Sending is in progress. Check the task again shortly.';
  return result.deduplicated
    ? 'Already awaiting management approval. No email has been sent.'
    : 'Awaiting management approval. No email has been sent.';
}

type Task = { client_id?: string; job_id?: string; candidate_id?: string };
type Capabilities = {
  partnerCanSourceCandidates: boolean;
  candidateProcessingActive: boolean;
  partnerCanDevelopClients: boolean;
  partnerCanCloseClients: boolean;
};
export function taskLinks(task: Task, role: Capabilities) {
  const links = [];
  const base = '/dashboard/partner/';
  const job = task.job_id && encodeURIComponent(task.job_id);
  if (
    task.candidate_id &&
    role.partnerCanSourceCandidates &&
    role.candidateProcessingActive
  )
    links.push({
      text: 'Open candidate',
      path:
        base +
        'candidates/' +
        encodeURIComponent(task.candidate_id) +
        (job ? '?job=' + job : ''),
    });
  if (task.client_id && role.partnerCanDevelopClients)
    links.push({
      text: 'Open client',
      path: base + 'clients?client=' + encodeURIComponent(task.client_id),
    });
  if (job && (role.partnerCanSourceCandidates || role.partnerCanCloseClients))
    links.push({ text: 'Open vacancy', path: base + 'vacancies?job=' + job });
  return links;
}

export function placementFromOffer(
  offer: any,
  jobs: any[],
  applications: any[],
  placements: any[],
) {
  if (
    !offer ||
    offer.status !== 'accepted' ||
    !['requested', 'under_review'].includes(offer.placement_review_status) ||
    offer.placement_id
  )
    return {
      error:
        'This offer is no longer awaiting placement. Check the latest decision.',
    };
  const job = jobs.find((j) => j.id === offer.job_id);
  const matches = (r: any) =>
    r.candidate_id === offer.candidate_id && r.job_id === offer.job_id;
  if (placements.some(matches))
    return {
      error:
        'A placement already exists for this person and vacancy. Check the ledger before continuing.',
    };
  if (!job?.client_id || !applications.some(matches))
    return {
      error:
        'The linked vacancy or application is unavailable. Review the offer with the partner.',
    };
  return {
    draft: {
      client_id: job.client_id,
      job_id: job.id,
      candidate_id: offer.candidate_id,
      annual_salary: String(offer.salary ?? ''),
      start_date: offer.proposed_start_date?.slice(0, 10) ?? '',
    },
  };
}
