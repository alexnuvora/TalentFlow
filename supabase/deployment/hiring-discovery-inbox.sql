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
-- Promotion locks the exact observed queue row and selected client, saves verified evidence,
-- and records the disposition in one transaction. A concurrent dismissal/refresh cannot win halfway.
create function public.promote_hiring_discovery(p_company uuid,p_id uuid,p_seen timestamptz,p_user uuid,p_client uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
 item public.hiring_discovery_inbox%rowtype;
 client public.clients%rowtype;
 saved uuid;
 reviewed timestamptz:=now();
begin
 select * into item from public.hiring_discovery_inbox where company_id=p_company and id=p_id for update;
 if not found or item.status<>'pending' or item.last_seen_at<>p_seen or item.last_seen_at<=reviewed-interval '48 hours' or item.last_seen_at>reviewed+interval '5 minutes' then return null; end if;
 select * into client from public.clients where company_id=p_company and id=p_client for share;
 if not found or client.status::text in ('closed','paused') or client.call_status::text in ('do_not_call','do_not_contact','not_interested','wrong_number') or lower(regexp_replace(btrim(client.company_name),'[[:space:]]+',' ','g'))<>lower(regexp_replace(btrim(item.employer_name),'[[:space:]]+',' ','g')) then return null; end if;
 insert into public.client_external_vacancies as v(company_id,client_id,title,location,source_url,source_domain,source_type,evidence_excerpt,last_verified_at,expires_at,status,discovered_by)
 values(p_company,p_client,item.title,nullif(item.location,''),item.source_url,split_part(split_part(item.source_url,'://',2),'/',1),'web',item.evidence_excerpt,reviewed,reviewed+interval '48 hours','verified','manual_review:'||p_user::text)
 on conflict(company_id,client_id,source_url,title) do update set location=excluded.location,source_domain=excluded.source_domain,source_type=excluded.source_type,evidence_excerpt=excluded.evidence_excerpt,last_verified_at=excluded.last_verified_at,expires_at=excluded.expires_at,status='verified',discovered_by=excluded.discovered_by
 where v.status in ('verified','stale')
 returning id into saved;
 if saved is null then return null; end if;
 update public.hiring_discovery_inbox set status='reviewed',reviewed_at=reviewed,reviewed_by=p_user,reviewed_vacancy_id=saved where id=item.id and company_id=p_company;
 return saved;
end;
$$;
revoke all on function public.promote_hiring_discovery(uuid,uuid,timestamptz,uuid,uuid) from public,anon,authenticated;
grant execute on function public.promote_hiring_discovery(uuid,uuid,timestamptz,uuid,uuid) to service_role;
-- Discovered boards are source suggestions, not known companies or verified vacancies.
create table public.hiring_board_candidates (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 provider text not null check (provider in ('greenhouse','lever','lever_eu')),
 board_token text not null check (board_token ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$'),
 board_key text generated always as (lower(board_token)) stored,
 source_url text not null check (char_length(source_url) between 1 and 2000),
 first_seen_at timestamptz not null,
 last_seen_at timestamptz not null check(last_seen_at>=first_seen_at),
 status text not null default 'pending' check(status in ('pending','dismissed')),
 reviewed_at timestamptz,
 reviewed_by uuid,
 unique(company_id,provider,board_key),
 check((status='pending' and reviewed_at is null and reviewed_by is null) or (status='dismissed' and reviewed_at is not null and reviewed_by is not null))
);
create index hiring_board_candidates_review_idx on public.hiring_board_candidates(company_id,status,last_seen_at desc,id desc);
alter table public.hiring_board_candidates enable row level security;
revoke all on public.hiring_board_candidates from public,anon,authenticated;
grant select on public.hiring_board_candidates to authenticated;
grant select,insert,update,delete on public.hiring_board_candidates to service_role;
create policy hiring_board_manager_select on public.hiring_board_candidates for select to authenticated using(company_id=(select public.current_company_id()) and (select public.is_manager()));
create function public.ingest_hiring_board_candidates(p_company uuid,p_observed_at timestamptz,p_records jsonb)
returns integer language plpgsql security invoker set search_path='' as $board_ingest$
declare affected integer;
begin
 if p_company is null or p_observed_at is null or p_observed_at>now()+interval '5 minutes' or p_observed_at<now()-interval '24 hours' then raise exception 'Invalid observation';end if;
 if jsonb_typeof(p_records) is distinct from 'array' or jsonb_array_length(p_records) not between 1 and 100 then raise exception 'Invalid batch';end if;
 insert into public.hiring_board_candidates as b(company_id,provider,board_token,source_url,first_seen_at,last_seen_at)
 select p_company,r.provider,r.board_token,r.source_url,p_observed_at,p_observed_at
 from jsonb_to_recordset(p_records) as r(provider text,board_token text,source_url text)
 on conflict(company_id,provider,board_key) do update set source_url=excluded.source_url,last_seen_at=excluded.last_seen_at
 where b.status='pending' and excluded.last_seen_at>b.last_seen_at;
 get diagnostics affected=row_count;
 return affected;
end;
$board_ingest$;
revoke all on function public.ingest_hiring_board_candidates(uuid,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.ingest_hiring_board_candidates(uuid,timestamptz,jsonb) to service_role;
commit;
