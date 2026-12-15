alter table public.site_analytics_daily drop constraint site_analytics_daily_event_name_check,
add constraint site_analytics_daily_event_name_check check(event_name in
('page_view','candidate_application','interest_registered','application_details_completed','application_submit_attempted','application_submit_failed','employer_enquiry','employer_form_start', 'employer_form_exit', 'employer_submit_attempt', 'employer_submit_error', 'employer_validation_error', 'employer_cta', 'employer_email_click', 'employer_fee_click'));
create or replace function public.record_site_analytics(p_page text, p_source text, p_event text)
 returns void
 language plpgsql
 set search_path to ''
as $function$
begin
 if p_page not in ('/','/about','/employers','/our-approach','/contact','/candidates','/partners','/careers',
 '/services/permanent-recruitment','/services/candidate-sourcing','/services/recruitment-for-smes',
 '/sectors/technology','/sectors/sales-business-development','/sectors/finance-accounting','/sectors/engineering',
 '/sectors/office-support','/sectors/industrial',
 '/sectors/hgv-driver-recruitment','/sectors/transport-logistics-recruitment-cheshire','/sectors/telesales-recruitment',
 '/sectors/childrens-residential-care-recruitment','/sectors/electrical-design-engineer-recruitment',
 '/locations/manchester','/locations/greater-manchester','/guides/employer-recruitment-questions',
 '/guides/choosing-a-recruitment-agency','/guides/how-to-hire-hgv-drivers','/tools/recruitment-fee-calculator',
 '/guides/hiring-your-first-employee','/guides/find-employees-for-your-business','/guides/indeed-linkedin-recruitment-alternatives','/guides/hiring-for-business-growth','/sectors/heating-engineer-recruitment',
 '/tools/recruitment-brief-template','/careers/opportunity','/campaign/opportunity') then
   raise exception 'Invalid public page';
 end if;
 if p_event in ('employer_enquiry','employer_form_start', 'employer_form_exit', 'employer_submit_attempt', 'employer_submit_error', 'employer_validation_error') and p_page not in ('/','/contact','/employers') then raise exception 'Invalid event page'; end if;
 if p_event in ('candidate_application','interest_registered','application_details_completed','application_submit_attempted','application_submit_failed') and p_page<>'/careers/opportunity' then raise exception 'Invalid event page'; end if;
 insert into public.site_analytics_daily(event_day,page,source,event_name,event_count)
 values ((now() at time zone 'UTC')::date,p_page,p_source,p_event,1)
 on conflict (event_day,page,source,event_name) do update
 set event_count=least(public.site_analytics_daily.event_count+1,1000000);
end;
$function$;

-- Enquiries already have manager-only Vorlen RLS. Retain it; allow only
-- follow-up fields and validate the client relationship with invoker rights.
alter table public.public_enquiries
 add column if not exists follow_up_on date,
 add column if not exists linked_client_id uuid references public.clients(id) on delete set null;
grant select(follow_up_on,linked_client_id), update(follow_up_on,linked_client_id)
 on public.public_enquiries to authenticated;
create or replace function private.guard_enquiry_client()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.linked_client_id is not null and
   (new.reason <> 'employer' or not exists (
     select 1 from public.clients c where c.id=new.linked_client_id
     and c.company_id='dfd61e8c-c03a-4b94-aa7f-a739ee20e64f'::uuid
   )) then raise exception 'Select a Vorlen employer record'; end if;
 return new;
end;
$$;
revoke all on function private.guard_enquiry_client() from public,anon,authenticated;
drop trigger if exists guard_enquiry_client on public.public_enquiries;
create trigger guard_enquiry_client before insert or update of linked_client_id,reason
on public.public_enquiries for each row execute function private.guard_enquiry_client();
