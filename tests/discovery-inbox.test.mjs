import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInboxHandler} from '../server/discovery-inbox.mjs';
import {validateDiscoveryBatch,matchesQueueRecord,freshObservation} from '../src/lib/discoveryInbox.mjs';
import {pushDiscoveryBatches} from '../scripts/push-discovery-batches.mjs';
const company='10000000-0000-4000-8000-000000000001',user='10000000-0000-4000-8000-000000000002',id='10000000-0000-4000-8000-000000000003';
const now=Date.parse('2026-12-04T06:20:00Z'),observed_at=new Date(now).toISOString(),secret='q'.repeat(40);
const row={company_name:'Example Ltd',title:'Engineer',location:'Manchester',source_url:'https://job-boards.greenhouse.io/example/jobs/123',evidence_excerpt:'Published job-board title: Engineer | Stated location: Manchester'};
const call=async(handler,body,authorization)=>{const res={statusCode:0,setHeader(){},end(s){this.body=JSON.parse(s)}};await handler({method:'POST',headers:{authorization},body},res);return res};
test('queue validates canonical source URLs, timestamps, bounds and duplicates',()=>{
 assert.equal(validateDiscoveryBatch({observed_at,records:[row]},now).records.length,1);
 for(const body of [{observed_at,records:[row,row]},{observed_at,records:[{...row,source_url:'https://example.com/jobs/1'}]},{observed_at,records:[{...row,source_url:row.source_url+'?x=1'}]},{observed_at:'2025-01-01',records:[row]}])assert.throws(()=>validateDiscoveryBatch(body,now));
});
test('collector secret denied before any database or manager access',async()=>{
 let touched=0;const handler=createInboxHandler({configuration:()=>({enabled:true,secret,company,service:'configured'}),manager:async()=>{touched++},db:async()=>{touched++},clock:()=>now});
 assert.equal((await call(handler,{action:'ingest',observed_at,records:[row]},'Bearer wrong')).statusCode,401);
 assert.equal(touched,0);
});
test('collector uses configured tenant, ignores request tenant, and never creates CRM records',async()=>{
 const handler=createInboxHandler({configuration:()=>({enabled:true,secret,company,service:'configured'}),clock:()=>now,db:async(table,params,headers,options)=>{assert.equal(table,'rpc/ingest_hiring_discovery');const b=JSON.parse(options.body);assert.equal(b.p_company,company);assert.deepEqual(b.p_records,[row]);return 1}});
 const r=await call(handler,{action:'ingest',company_id:'wrong',observed_at,records:[row]},'Bearer '+secret);assert.equal(r.statusCode,200);assert.deepEqual(r.body,{observations:1,changed:1,verified:false,outreach:false});
});
test('manager access and tenant scoped read use the authenticated context',async()=>{
 const cfg=()=>({anon:'configured',service:'configured'});
 const denied=createInboxHandler({configuration:cfg,manager:async()=>({status:403,error:'Denied'}),db:async()=>assert.fail('database access')});
 assert.equal((await call(denied,{action:'list'},'Bearer user')).statusCode,403);
 const handler=createInboxHandler({configuration:cfg,clock:()=>now,manager:async()=>({profile:{company_id:company},user:{id:user},headers:{authorization:'Bearer manager'}}),db:async(table,p,h)=>{assert.equal(table,'hiring_discovery_inbox');assert.equal(p.company_id,'eq.'+company);assert.equal(p.status,'eq.pending');assert.equal(h.authorization,'Bearer manager');return [{id,last_seen_at:observed_at}]}});
 const r=await call(handler,{action:'list',company_id:'other'},'Bearer user');assert.equal(r.statusCode,200);assert.equal(r.body.rows[0].fresh,true);
});
test('dismissal uses tenant, pending state and observed timestamp compare-and-set',async()=>{
 const handler=createInboxHandler({configuration:()=>({anon:'configured',service:'configured'}),clock:()=>now,manager:async()=>({profile:{company_id:company},user:{id:user}}),db:async(table,p,h,o)=>{assert.equal(p.company_id,'eq.'+company);assert.equal(p.id,'eq.'+id);assert.equal(p.status,'eq.pending');assert.equal(p.last_seen_at,'eq.'+observed_at);assert.equal(JSON.parse(o.body).reviewed_by,user);return []}});
 assert.equal((await call(handler,{action:'dismiss',id,last_seen_at:observed_at},'Bearer user')).statusCode,409);
});
test('queue promotion compares exact source evidence and rejects stale observation',()=>{
 const q={employer_name:row.company_name,title:row.title,location:row.location,source_url:row.source_url,evidence_excerpt:row.evidence_excerpt};
 assert.equal(matchesQueueRecord(row,q),true);assert.equal(matchesQueueRecord({...row,title:'Different'},q),false);assert.equal(freshObservation(observed_at,now+48*3600000),false);
});
test('ingestion client allows only exact Vorlen endpoints and validates response',async()=>{
 const result={manifest:{finished_at:new Date().toISOString()},batches:[[row]]};
 await assert.rejects(pushDiscoveryBatches(result,{endpoint:'https://evil.example/api/discovery-inbox',secret,fetcher:async()=>assert.fail('secret leak')}));
 const receipts=await pushDiscoveryBatches(result,{endpoint:'https://www.vorlen.co.uk/api/discovery-inbox',secret,fetcher:async(url,o)=>{assert.equal(o.redirect,'error');assert.equal(JSON.parse(o.body).action,'ingest');return Response.json({observations:1,changed:1,verified:false,outreach:false})}});
 assert.equal(receipts.length,1);
});
test('deployment SQL enables tenant read RLS and prevents disposition reset',()=>{
 const sql=readFileSync(new URL('../supabase/deployment/hiring-discovery-inbox.sql',import.meta.url),'utf8');
 assert.match(sql,/enable row level security/i);assert.match(sql,/company_id=\(select public.current_company_id\(\)\)/);assert.match(sql,/inbox.status='pending' and excluded.last_seen_at>inbox.last_seen_at/);assert.match(sql,/revoke all on function public.ingest_hiring_discovery.*from public,anon,authenticated/);assert.doesNotMatch(sql,/security definer/i);
});

test('promotion is transactional, locks pending queue and protects removed vacancies',()=>{
 const sql=readFileSync(new URL('../supabase/deployment/hiring-discovery-inbox.sql',import.meta.url),'utf8');
 assert.match(sql,/promote_hiring_discovery/);assert.match(sql,/and id=p_id for update/);assert.match(sql,/item.last_seen_at<>p_seen/);assert.match(sql,/where v.status in \('verified','stale'\)/);assert.match(sql,/status='reviewed',reviewed_at=reviewed/);
 const handler=readFileSync(new URL('../server/hiring-discovery.mjs',import.meta.url),'utf8');
 assert.match(handler,/rpc\/promote_hiring_discovery/);assert.doesNotMatch(handler,/rpc\/ack_hiring_discovery/);
});
test('non-ASCII wrong credentials and array auth headers safely deny access',async()=>{
 const handler=createInboxHandler({configuration:()=>({enabled:true,secret,company,service:'configured'}),clock:()=>now,db:async()=>assert.fail('unexpected DB')});
 for(const authorization of ['Bearer '+'é'.repeat(40),['Bearer '+secret]])assert.equal((await call(handler,{action:'ingest',observed_at,records:[row]},authorization)).statusCode,401);
});
