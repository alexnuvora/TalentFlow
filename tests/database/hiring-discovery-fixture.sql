-- Synthetic prerequisite schema only. Never run against a real workspace.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create table public.companies(id uuid primary key);
create table public.clients(id uuid primary key,company_id uuid not null references public.companies(id),company_name text not null,status text not null,call_status text not null);
create table public.client_external_vacancies(
 id uuid primary key default gen_random_uuid(),company_id uuid not null,client_id uuid not null references public.clients(id),
 title text not null,location text,source_url text not null,source_domain text not null,source_type text not null,
 evidence_excerpt text,last_verified_at timestamptz not null,expires_at timestamptz not null,status text not null check(status in ('verified','stale','removed')),discovered_by text not null,
 unique(company_id,client_id,source_url,title));
create function public.current_company_id() returns uuid language sql stable as $$ select nullif(current_setting('fixture.company',true),'')::uuid $$;
create function public.is_manager() returns boolean language sql stable as $$ select coalesce(current_setting('fixture.manager',true),'')='true' $$;
grant usage on schema public to anon,authenticated,service_role;
grant select on public.companies,public.clients to service_role;
-- Row locks require UPDATE privilege.
grant update on public.clients to service_role;
grant select,insert,update on public.client_external_vacancies to service_role;
insert into public.companies values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
insert into public.clients values
 ('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001','Fixture Employer','active','new'),
 ('00000000-0000-4000-8000-000000000022','00000000-0000-4000-8000-000000000002','Fixture Employer','active','new');
