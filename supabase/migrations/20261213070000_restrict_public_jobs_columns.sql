-- Restrict what the public (anon) key can read and write.
--
-- ORDER OF DEPLOYMENT MATTERS: deploy the app build from this branch first (it stops requesting
-- hirer_name_snapshot), confirm /careers and a job page load, then apply this migration. Applying it
-- while the old build is live would make every public job query fail.
--
-- Why: the anon role had table-wide SELECT on public.jobs, so anyone holding the publishable key
-- (it is in the public repo and the site bundle) could read hirer_name_snapshot and
-- client_instruction_reference for every published job, which defeats the "confidential client"
-- presentation. It also held INSERT/UPDATE/DELETE/TRUNCATE on ~40 internal tables. RLS currently
-- blocks row access to those, but a grant should not depend on a single control.

-- 1. jobs: anon may read only the columns shown on public vacancy pages.
revoke all on public.jobs from anon;
grant select (
  id, title, slug, description, employment_type, location, salary_min, salary_max, commission_text,
  status, requirements, created_at, application_questions, application_mode, opportunity_notice,
  start_date, start_date_text, duration_text, duties, work_days_hours, health_safety_risks,
  health_safety_measures, required_qualifications, expenses_text, minimum_remuneration_text,
  pay_interval, notice_period, agency_legal_name_snapshot, works_with_vulnerable_people,
  qualification_verification_required
) on public.jobs to anon;

-- 2. campaigns / campaign_links: read-only for anon (RLS still limits rows to active ones).
revoke all on public.campaigns, public.campaign_links from anon;
grant select on public.campaigns, public.campaign_links to anon;

-- 3. Every other public table: anon has no policies there, so remove the unused grants.
do $$
declare r record;
begin
  for r in
    select tablename from pg_tables
    where schemaname = 'public' and tablename not in ('jobs', 'campaigns', 'campaign_links')
  loop
    execute format('revoke all on public.%I from anon', r.tablename);
  end loop;
end $$;
