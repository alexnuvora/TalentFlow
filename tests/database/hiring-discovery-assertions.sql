-- The same checked-in migration is executed by CI before these assertions.
-- No real company, credentials or contact data.
do $$
begin
 if has_table_privilege('anon','public.hiring_discovery_inbox','SELECT')
 or has_table_privilege('anon','public.hiring_board_candidates','SELECT')
 or has_table_privilege('authenticated','public.hiring_discovery_inbox','INSERT')
 or has_table_privilege('authenticated','public.hiring_board_candidates','UPDATE')
 or has_function_privilege('authenticated','public.ingest_hiring_discovery(uuid,timestamptz,jsonb)','EXECUTE')
 or has_function_privilege('anon','public.ingest_hiring_board_candidates(uuid,timestamptz,jsonb)','EXECUTE')
 or has_function_privilege('authenticated','public.promote_hiring_discovery(uuid,uuid,timestamptz,uuid,uuid)','EXECUTE')
 then raise exception 'Unexpected client mutation or function privileges'; end if;
end $$;

set role service_role;
do $$
declare
 tenant_a uuid:='00000000-0000-4000-8000-000000000001';
 tenant_b uuid:='00000000-0000-4000-8000-000000000002';
 client_a uuid:='00000000-0000-4000-8000-000000000011';
 client_b uuid:='00000000-0000-4000-8000-000000000022';
 actor uuid:='00000000-0000-4000-8000-000000000099';
 seen timestamptz:=now()-interval '1 minute';
 jobs jsonb:='[{"company_name":"Fixture Employer","title":"Engineer","location":"Manchester","source_url":"https://job-boards.greenhouse.io/fixture/jobs/1","evidence_excerpt":"Fixture evidence"}]';
 boards jsonb:='[{"provider":"greenhouse","board_token":"Fixture","source_url":"https://job-boards.greenhouse.io/fixture/jobs/1"}]';
 item uuid;
 saved uuid;
begin
 if public.ingest_hiring_discovery(tenant_a,seen,jobs)<>1 then raise exception 'First vacancy ingestion failed'; end if;
 if public.ingest_hiring_discovery(tenant_a,seen,jobs)<>0 then raise exception 'Duplicate vacancy ingestion'; end if;
 if public.ingest_hiring_discovery(tenant_b,seen,jobs)<>1 then raise exception 'Tenant B ingestion failed'; end if;
 if public.ingest_hiring_board_candidates(tenant_a,seen,boards)<>1 then raise exception 'First board ingestion failed'; end if;
 if public.ingest_hiring_board_candidates(tenant_a,seen,boards)<>0 then raise exception 'Duplicate board ingestion'; end if;
 if public.ingest_hiring_board_candidates(tenant_b,seen,boards)<>1 then raise exception 'Tenant B board ingestion failed'; end if;
 select id into strict item from public.hiring_discovery_inbox where company_id=tenant_a;
 if public.promote_hiring_discovery(tenant_a,item,seen,actor,client_b) is not null then raise exception 'Cross-tenant promotion'; end if;
 if public.promote_hiring_discovery(tenant_a,item,seen-interval '1 second',actor,client_a) is not null then raise exception 'Stale snapshot promotion'; end if;
 saved:=public.promote_hiring_discovery(tenant_a,item,seen,actor,client_a);
 if saved is null then raise exception 'Valid promotion failed'; end if;
 if not exists(select 1 from public.client_external_vacancies where id=saved and company_id=tenant_a and client_id=client_a and status='verified') then raise exception 'Promoted vacancy missing'; end if;
 if not exists(select 1 from public.hiring_discovery_inbox where id=item and status='reviewed' and reviewed_vacancy_id=saved) then raise exception 'Review not persisted'; end if;
 if public.ingest_hiring_discovery(tenant_a,seen+interval '1 second',jobs)<>0 then raise exception 'Reviewed vacancy reopened'; end if;
 update public.hiring_board_candidates set status='dismissed',reviewed_at=now(),reviewed_by=actor where company_id=tenant_a;
 if public.ingest_hiring_board_candidates(tenant_a,seen+interval '1 second',boards)<>0 then raise exception 'Dismissed board reopened'; end if;
end $$;
reset role;
set role authenticated;
select set_config('fixture.company','00000000-0000-4000-8000-000000000001',false);
select set_config('fixture.manager','true',false);
do $$
begin
 if (select count(*) from public.hiring_discovery_inbox)<>1 or (select count(*) from public.hiring_board_candidates)<>1 then raise exception 'Manager tenant isolation failed'; end if;
 if exists(select 1 from public.hiring_discovery_inbox where company_id<>'00000000-0000-4000-8000-000000000001') then raise exception 'Cross-tenant vacancy read'; end if;
 if exists(select 1 from public.hiring_board_candidates where company_id<>'00000000-0000-4000-8000-000000000001') then raise exception 'Cross-tenant board read'; end if;
end $$;
select set_config('fixture.manager','false',false);
do $$
begin
 if exists(select 1 from public.hiring_discovery_inbox) or exists(select 1 from public.hiring_board_candidates) then raise exception 'Non-manager read'; end if;
end $$;
reset role;
select 'Hiring discovery migration and fixture assertions passed' as result;
