import test from 'node:test';
import assert from 'node:assert/strict';
import {boardCandidate,validateBoardSearchConfig,extractBoardCandidates,collectBoardCandidates,validateBoardBatch} from '../src/lib/boardDiscovery.mjs';
import {createInboxHandler} from '../server/discovery-inbox.mjs';
import {readFileSync} from 'node:fs';
const q={role:'Engineer',location:'Manchester',host:'job-boards.greenhouse.io'},config={approved:true,permission_reference:'Synthetic QA permission fixture',queries:[q]},url='https://job-boards.greenhouse.io/example/jobs/123';
const record={provider:'greenhouse',board_token:'example',source_url:url};
test('board identifiers derive only from matching supported posting paths',()=>{
 assert.deepEqual(boardCandidate(url+'?utm_source=test#detail'),record);
 for(const bad of ['https://example.com/example/jobs/123','https://jobs.lever.co.evil.test/example/123','http://job-boards.greenhouse.io/example/jobs/123','https://job-boards.greenhouse.io/example','https://job-boards.greenhouse.io/example/jobs/abc','https://job-boards.greenhouse.io/example/jobs/123/apply','https://user@job-boards.greenhouse.io/example/jobs/123'])assert.equal(boardCandidate(bad),null);
});
test('commercial storage approval and query caps are mandatory',()=>{
 assert.throws(()=>validateBoardSearchConfig(JSON.stringify({...config,approved:false})));
 assert.throws(()=>validateBoardSearchConfig(JSON.stringify({...config,permission_reference:''})));
 assert.throws(()=>validateBoardSearchConfig(JSON.stringify({...config,queries:[q,q]})));
 assert.throws(()=>validateBoardSearchConfig(JSON.stringify({...config,queries:[{...q,role:'site:evil.test'}]})));
 assert.equal(validateBoardSearchConfig(JSON.stringify(config)).queries.length,1);
});
test('search extracts board identity only, drops arbitrary snippets and duplicate boards',()=>{
 const rows=extractBoardCandidates({web:{results:[{url,title:'Pretend company name',description:'personal data'},{url:url.replace('123','456')},{url:'https://jobs.lever.co/example/abc'}]}},q);
 assert.deepEqual(rows,[record]);assert.equal('company_name' in rows[0],false);
});
test('provider requests are bounded and stop on quota errors without claiming completeness',async()=>{
 const c=validateBoardSearchConfig(JSON.stringify({...config,queries:[q,{...q,location:'Leeds'},{...q,location:'York'}]}));let calls=0;
 const r=await collectBoardCandidates(c,{key:'fixture',pause:async()=>{},fetcher:async(u,o)=>{assert.equal(new URL(u).hostname,'api.search.brave.com');assert.equal(o.redirect,'error');return ++calls===1?Response.json({web:{results:[{url}]}}):new Response('',{status:429})}});
 assert.equal(calls,2);assert.equal(r.complete,false);assert.deepEqual(r.candidates,[record]);assert.equal(r.verified,false);
});
test('batch rejects noncanonical, mismatched and duplicate board identities',()=>{
 const observed_at=new Date().toISOString();
 assert.equal(validateBoardBatch({observed_at,records:[record]}).records.length,1);
 for(const records of [[{...record,board_token:'different'}],[{...record,source_url:url+'?x=1'}],[record,record]])assert.throws(()=>validateBoardBatch({observed_at,records}));
});
test('board ingestion requires separate secret, exact configured workspace and dedicated RPC',async()=>{
 const company='10000000-0000-4000-8000-000000000001',secret='b'.repeat(40);let calls=0;
 const handler=createInboxHandler({configuration:()=>({boardEnabled:true,boardSecret:secret,secret:'a'.repeat(40),company,service:'configured'}),db:async(table,p,h,o)=>{calls++;assert.equal(table,'rpc/ingest_hiring_board_candidates');assert.equal(JSON.parse(o.body).p_company,company);return 1}});
 const req=async auth=>{const res={statusCode:0,setHeader(){},end(s){this.body=JSON.parse(s)}};await handler({method:'POST',headers:{authorization:'Bearer '+auth},body:{action:'ingest-boards',observed_at:new Date().toISOString(),records:[record],company_id:'other'}},res);return res};
 assert.equal((await req('a'.repeat(40))).statusCode,401);assert.equal(calls,0);assert.equal((await req(secret)).statusCode,200);assert.equal(calls,1);
});
test('board storage has separate RLS, durable dispositions and no client creation',()=>{
 const sql=readFileSync(new URL('../supabase/deployment/hiring-discovery-inbox.sql',import.meta.url),'utf8');
 assert.match(sql,/alter table public.hiring_board_candidates enable row level security/);
 assert.match(sql,/unique\(company_id,provider,board_key\)/);
 assert.match(sql,/where b.status='pending' and excluded.last_seen_at>b.last_seen_at/);
 assert.match(sql,/revoke all on function public.ingest_hiring_board_candidates.*from public,anon,authenticated/);
});
