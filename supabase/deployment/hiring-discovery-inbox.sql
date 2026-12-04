-- Reviewed deployment script: apply as a migration in a staging project before production.
-- No production data, credentials or generated workspace IDs embedded.
begin;
create table public.hiring_discovery_inbox (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 employer_name text not null check (char_length(employer_name) between 1 and 200),
 title text not null check (char_length(title) between 1 and 200),
 location text not null default '' check (char_length(location)<=200),
 source_url text not null check (char_length(source_url) between 1 and 2000),
 evidence_excerpt text not null check (char_length(evidence_excerpt) between 1 and 500),
 first_seen_at timestamptz not null,
 last_seen_at timestamptz not null check (last_seen_at>=first_seen_at),
 status text not null default 'pending' check (status in ('pending','dismissed','reviewed')),
 reviewed_at timestamptz,
 reviewed_by uuid,
 reviewed_vacancy_id uuid references public.client_external_vacancies(id) on delete set null,
 unique(company_id,source_url),
 check ((status='pending' and reviewed_at is null and reviewed_by is null and reviewed_vacancy_id is null)
 or (status in ('dismissed','reviewed') and reviewed_at is not null and reviewed_by is not null))
);
create index hiring_discovery_inbox_review_idx on public.hiring_discovery_inbox(company_id,status,last_seen_at desc,id desc);
alter table public.hiring_discovery_inbox enable row level security;
revoke all on public.hiring_discovery_inbox from public,anon,authenticated;
grant select on public.hiring_discovery_inbox to authenticated;
grant select,insert,update,delete on public.hiring_discovery_inbox to service_role;
create policy hiring_discovery_manager_select on public.hiring_discovery_inbox for select to authenticated
 using (company_id=(select public.current_company_id()) and (select public.is_manager()));
-- Atomic upsert: concurrent sightings cannot reset a disposition; older snapshots cannot overwrite newer evidence.
create function public.ingest_hiring_discovery(p_company uuid,p_observed_at timestamptz,p_records jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare affected integer;
begin
 if p_company is null or p_observed_at is null or p_observed_at>now()+interval '5 minutes' or p_observed_at<now()-interval '24 hours' then raise exception 'Invalid observation'; end if;
 if jsonb_typeof(p_records) is distinct from 'array' or jsonb_array_length(p_records) not between 1 and 100 then raise exception 'Invalid review batch'; end if;
 insert into public.hiring_discovery_inbox as inbox(company_id,employer_name,title,location,source_url,evidence_excerpt,first_seen_at,last_seen_at)
 select p_company,x.company_name,x.title,coalesce(x.location,''),x.source_url,x.evidence_excerpt,p_observed_at,p_observed_at
 from jsonb_to_recordset(p_records) as x(company_name text,title text,location text,source_url text,evidence_excerpt text)
 on conflict(company_id,source_url) do update set employer_name=excluded.employer_name,title=excluded.title,location=excluded.location,evidence_excerpt=excluded.evidence_excerpt,last_seen_at=excluded.last_seen_at
 where inbox.status='pending' and excluded.last_seen_at>inbox.last_seen_at and lower(inbox.employer_name)=lower(excluded.employer_name);
 get diagnostics affected=row_count;
 return affected;
end;
$$;
revoke all on function public.ingest_hiring_discovery(uuid,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.ingest_hiring_discovery(uuid,timestamptz,jsonb) to service_role;
-- A dedicated acknowledgement function binds a reviewed row to the exact verified vacancy.
-- Only called by the server after re-verifying manager identity and original source review.
create function public.ack_hiring_discovery(p_company uuid,p_id uuid,p_seen timestamptz,p_user uuid,p_vacancy uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare changed integer;
begin
 update public.hiring_discovery_inbox i set status='reviewed',reviewed_at=now(),reviewed_by=p_user,reviewed_vacancy_id=p_vacancy
 where i.company_id=p_company and i.id=p_id and i.status='pending' and i.last_seen_at=p_seen
 and exists(select 1 from public.client_external_vacancies v join public.clients c on c.id=v.client_id and c.company_id=v.company_id
 where v.id=p_vacancy and v.company_id=p_company and v.status='verified' and v.expires_at>now()
 and v.source_url=i.source_url and v.title=i.title and coalesce(v.location,'')=i.location
 and lower(regexp_replace(btrim(c.company_name),'[[:space:]]+',' ','g'))=lower(regexp_replace(btrim(i.employer_name),'[[:space:]]+',' ','g')));
 get diagnostics changed=row_count;
 return changed=1;
end;
$$;
revoke all on function public.ack_hiring_discovery(uuid,uuid,timestamptz,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ack_hiring_discovery(uuid,uuid,timestamptz,uuid,uuid) to service_role;
commit;
