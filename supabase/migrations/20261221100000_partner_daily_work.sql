-- Keep the time of submission separate from later edits. Historical rows
-- deliberately stay null because updated_at is not proof of submission.
alter table public.partner_candidate_pipeline add column if not exists recommended_at timestamptz;
create or replace function private.stamp_partner_recommendation()
returns trigger language plpgsql set search_path='' as $$
begin
  if new.stage <> 'recommended' then new.recommended_at := null;
  elsif tg_op='INSERT' or old.stage is distinct from 'recommended'
       or (new.manager_status='pending' and old.manager_status='declined') then
    new.recommended_at := now();
  else new.recommended_at := old.recommended_at;
  end if;
  return new;
end $$;
drop trigger if exists stamp_partner_recommendation on public.partner_candidate_pipeline;
create trigger stamp_partner_recommendation before insert or update on public.partner_candidate_pipeline
for each row execute function private.stamp_partner_recommendation();

-- Concurrent requests should not result in two accidental owners. This
-- constraint applies to the request flow, not deliberate shared portfolios.
create or replace function private.check_candidate_request_owner()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.status in ('pending','approved') then
    perform 1 from public.candidates where id=new.candidate_id and company_id=new.company_id and erased_at is null for update;
    if not found then raise exception 'Candidate no longer available.'; end if;
    if exists (select 1 from public.partner_assignments a
       where a.company_id=new.company_id and a.candidate_id=new.candidate_id and a.completed_at is null
       and a.partner_id<>new.partner_id) then
      raise exception 'Another partner is handling this candidate. Ask management to review ownership.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists check_candidate_request_owner on public.partner_candidate_access_requests;
create trigger check_candidate_request_owner before insert or update of status on public.partner_candidate_access_requests
for each row execute function private.check_candidate_request_owner();

-- The manager uses existing RLS permissions to assign the first owner.
create or replace function public.assign_inbound_partner(p_application uuid,p_partner uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare v_app public.applications%rowtype;
begin
  select a.* into v_app from public.applications a
    join public.profiles m on m.company_id=a.company_id and m.id=auth.uid() and m.role in ('owner','manager')
    where a.id=p_application and a.status='received';
  if not found then raise exception 'This application is no longer available to assign.'; end if;
  perform 1 from public.candidates c where c.id=v_app.candidate_id and c.company_id=v_app.company_id and c.erased_at is null for update;
  if not found then raise exception 'Candidate unavailable.'; end if;
  if exists(select 1 from public.partner_assignments where company_id=v_app.company_id and candidate_id=v_app.candidate_id and completed_at is null)
    then raise exception 'Assignment changed. Refresh to check the current owner.'; end if;
  perform 1 from public.partner_assignments a
   join public.partner_profiles pp on pp.user_id=a.partner_id and pp.company_id=a.company_id
   join public.profiles p on p.id=a.partner_id and p.company_id=a.company_id and p.role='partner'
   join public.partner_onboarding o on o.partner_id=a.partner_id and o.company_id=a.company_id
   where a.company_id=v_app.company_id and a.job_id=v_app.job_id and a.partner_id=p_partner
    and a.completed_at is null and pp.active and pp.specialism in ('hybrid','candidate_sourcer') and o.status='active' for share of a;
  if not found then raise exception 'Select an active recruiter assigned to this vacancy.'; end if;
  insert into public.partner_assignments(company_id,partner_id,candidate_id,priority,objective)
    values(v_app.company_id,p_partner,v_app.candidate_id,'normal','Review received application');
end $$;
revoke all on function public.assign_inbound_partner(uuid,uuid) from public,anon;
grant execute on function public.assign_inbound_partner(uuid,uuid) to authenticated;

-- A single database transaction for the activity and any promised callback.
-- The request ID makes a retry after a dropped response safe.
alter table public.partner_tasks add column if not exists candidate_callback boolean not null default false;
create unique index if not exists partner_open_candidate_callback
 on public.partner_tasks(company_id,partner_id,candidate_id,job_id) nulls not distinct
 where candidate_callback and status in ('open','in_progress');

create or replace function public.partner_log_candidate_call(
 p_request uuid, p_candidate uuid, p_job uuid, p_outcome text, p_notes text, p_due timestamptz
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_user uuid:=auth.uid(); v_company uuid:=private.current_company_id();
  v_name text; v_task uuid; v_label text;
begin
  if v_user is null or v_company is null or private.partner_is_active(v_user) is not true
     or private.partner_can_source_candidates(v_user) is not true
     or public.candidate_processing_allowed(v_company) is not true
     or not exists(select 1 from public.profiles where id=v_user and company_id=v_company and role='partner')
     then raise exception 'An active recruiting partner account is required.'; end if;
  select full_name into v_name from public.candidates
    where id=p_candidate and company_id=v_company and erased_at is null for update;
  if not found then raise exception 'Candidate unavailable.'; end if;
  perform 1 from public.partner_assignments where company_id=v_company and partner_id=v_user
    and candidate_id=p_candidate and completed_at is null for share;
  if not found then raise exception 'This candidate is no longer assigned to you.'; end if;
  if p_job is not null then
    perform 1 from public.partner_assignments a join public.partner_candidate_pipeline p
      on p.job_id=a.job_id and p.company_id=a.company_id and p.partner_id=a.partner_id
      where a.company_id=v_company and a.partner_id=v_user and a.job_id=p_job
        and p.candidate_id=p_candidate and a.completed_at is null for share of a;
    if not found then raise exception 'Check the candidate and assigned vacancy.'; end if;
  end if;
  v_label:=case p_outcome when 'no_answer' then 'No answer' when 'interested' then 'Interested'
     when 'not_interested' then 'Not interested' when 'call_back' then 'Call back'
     when 'qualified' then 'Qualified' when 'unsuitable' then 'Unsuitable' end;
  if p_request is null or v_label is null or length(coalesce(p_notes,''))>3000 then raise exception 'Check the call details.'; end if;
  if p_outcome in ('qualified','unsuitable') and (p_job is null or nullif(btrim(p_notes),'') is null)
    then raise exception 'Choose a vacancy and record evidence for this outcome.'; end if;
  if exists(select 1 from public.partner_communication_events where id=p_request and company_id=v_company
    and partner_id=v_user and candidate_id=p_candidate and job_id is not distinct from p_job
    and metadata->>'call_outcome'=p_outcome and metadata->>'request'=p_request::text) then return p_request; end if;
  if (p_due is null and p_outcome='call_back') or
     (p_due is not null and (p_outcome not in ('call_back','no_answer','interested') or not isfinite(p_due) or p_due<=now()))
    then raise exception 'Choose a future callback time.'; end if;
  if p_due is not null then
    select id into v_task from public.partner_tasks where company_id=v_company and partner_id=v_user
      and candidate_id=p_candidate and job_id is not distinct from p_job and candidate_callback
      and status in ('open','in_progress') for update;
    if found then
      update public.partner_tasks set due_at=p_due where id=v_task;
    else
      insert into public.partner_tasks(company_id,partner_id,candidate_id,job_id,task_type,title,due_at,priority,status,candidate_callback)
       values(v_company,v_user,p_candidate,p_job,'call','Call back '||coalesce(v_name,'candidate'),p_due,'normal','open',true)
       returning id into v_task;
    end if;
  elsif p_outcome in ('not_interested','unsuitable') then
    update public.partner_tasks set status='cancelled',completed_at=now()
     where company_id=v_company and partner_id=v_user and candidate_id=p_candidate
       and job_id is not distinct from p_job and candidate_callback and status in ('open','in_progress');
  end if;
  insert into public.partner_communication_events(id,company_id,partner_id,candidate_id,job_id,event_type,channel,direction,subject,summary,metadata)
    values(p_request,v_company,v_user,p_candidate,p_job,'call','phone','outbound','Call · '||v_label,
      coalesce(nullif(btrim(p_notes),''),v_label),
      jsonb_build_object('workflow_kind','call','call_outcome',p_outcome,'request',p_request,'callback_at',p_due,'task_id',v_task));
  return p_request;
end $$;
revoke all on function public.partner_log_candidate_call(uuid,uuid,uuid,text,text,timestamptz) from public,anon;
grant execute on function public.partner_log_candidate_call(uuid,uuid,uuid,text,text,timestamptz) to authenticated;

-- Counts across the vacancy are useful for prioritisation. Do not return
-- another partner's identity, candidates, contact details or contract terms.
create or replace function public.partner_vacancy_briefs()
returns table(job_id uuid, applicants bigint, received bigint, in_progress bigint,
 interviews bigint, employer_update timestamptz, estimate_low numeric, estimate_high numeric, currency text)
language sql stable security definer set search_path='' as $$
 with visible as (
   select j.*, a.candidate_commission_percent as share,
     (private.partner_can_source_candidates(auth.uid()) and public.candidate_processing_allowed(j.company_id)) as can_source
   from public.jobs j
   join public.partner_assignments pa on pa.job_id=j.id and pa.company_id=j.company_id and pa.completed_at is null
   join public.partner_profiles pp on pp.user_id=pa.partner_id and pp.company_id=j.company_id
   join public.partner_onboarding o on o.company_id=j.company_id and o.partner_id=pa.partner_id
   left join public.partner_agreements a on a.id=o.agreement_id and a.partner_id=pa.partner_id
    and a.company_id=j.company_id and a.status='accepted' and a.commission_model='split_15_15'
   where pa.partner_id=auth.uid() and private.partner_is_active(auth.uid())
     and j.company_id=private.current_company_id() and pp.specialism in ('hybrid','candidate_sourcer','lead_closer')
 )
 select j.id,
  case when j.can_source then apps.total end,
  case when j.can_source then apps.incoming end,
  case when j.can_source then (select count(distinct p.candidate_id) from public.partner_candidate_pipeline p
    join public.candidates c on c.id=p.candidate_id and c.company_id=j.company_id and c.erased_at is null
    where p.company_id=j.company_id and p.job_id=j.id and p.stage not in ('paused','rejected')
    and p.manager_status is distinct from 'declined') end,
  case when public.candidate_processing_allowed(j.company_id) then
    (select count(distinct i.candidate_id) from public.interviews i where i.company_id=j.company_id
      and i.job_id=j.id and i.status='scheduled' and i.scheduled_at>=now()) end,
  (select max(greatest(s.client_feedback_at,s.client_decision_at)) from public.candidate_submissions s
    where s.company_id=j.company_id and s.job_id=j.id),
  round(ct.low*j.share/100,2), round(ct.high*j.share/100,2), ct.currency::text
 from visible j
 cross join lateral (
   select count(distinct a.candidate_id) total, count(distinct a.candidate_id) filter(where a.status='received') incoming
   from public.applications a join public.candidates c on c.id=a.candidate_id and c.company_id=j.company_id and c.erased_at is null
   where a.job_id=j.id and a.company_id=j.company_id and a.status not in ('withdrawn','rejected')
 ) apps
 left join lateral (
   select max(k.currency) currency,
    max(case when k.fee_model='flat_fee' then k.flat_fee
             when k.fee_model='percentage_salary' and k.currency='GBP' then j.salary_min*k.fee_percentage/100 end) low,
    max(case when k.fee_model='flat_fee' then k.flat_fee
             when k.fee_model='percentage_salary' and k.currency='GBP' then j.salary_max*k.fee_percentage/100 end) high
   from public.client_contracts k where k.company_id=j.company_id and k.client_id=j.client_id
    and k.status='active' and (k.expires_at is null or k.expires_at>=now())
    and (k.signed_at is not null or k.source_terms_accepted_at is not null)
   having count(*)=1
 ) ct on j.can_source and j.share is not null and private.partner_job_sourcing_allowed(j.id,j.company_id)
$$;
revoke all on function public.partner_vacancy_briefs() from public,anon;
grant execute on function public.partner_vacancy_briefs() to authenticated;
