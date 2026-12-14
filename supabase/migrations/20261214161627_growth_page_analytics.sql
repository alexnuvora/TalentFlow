-- Add the five public employer resources to the existing consented analytics allowlist only.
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
 if p_event='employer_enquiry' and p_page<>'/contact' then raise exception 'Invalid event page'; end if;
 if p_event in ('candidate_application','interest_registered','application_details_completed','application_submit_attempted','application_submit_failed') and p_page<>'/careers/opportunity' then raise exception 'Invalid event page'; end if;
 insert into public.site_analytics_daily(event_day,page,source,event_name,event_count)
 values ((now() at time zone 'UTC')::date,p_page,p_source,p_event,1)
 on conflict (event_day,page,source,event_name) do update
 set event_count=least(public.site_analytics_daily.event_count+1,1000000);
end;
$function$;
