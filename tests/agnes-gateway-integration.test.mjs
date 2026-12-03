import test from 'node:test';
import assert from 'node:assert/strict';
const U='00000000-0000-0000-0000-000000000001',C='00000000-0000-0000-0000-000000000002',V='00000000-0000-0000-0000-000000000003',T='00000000-0000-0000-0000-000000000004';
const ROOT='https://intelligence.example.invalid';
process.env.SUPABASE_URL=ROOT;
process.env.SUPABASE_ANON_KEY='synthetic-anon';
const {default:handler}=await import('../server/outreach-draft.mjs');
function response(){return {statusCode:0,headers:{},setHeader(k,v){this.headers[k]=v},end(s){this.body=JSON.parse(s)}}}
const good={body:'Hello, I noticed Example Ltd advertised an Engineer position and wondered whether recruitment is still ongoing. Would a brief conversation about recruitment support be useful?',review_required:true,sent:false};
function mock({role='manager',authStatus=200,company=T,client=true,vacancy=true,expired=false,provider=good,status=200,userId=U}={}){
 const calls=[];
 const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
 const fetcher=async(url,opt)=>{
  const parsed=new URL(url);assert.equal(parsed.origin,ROOT,'No external provider or live database requests allowed');
  calls.push({path:parsed.pathname,query:parsed.searchParams,body:opt.body,headers:opt.headers});
  switch(parsed.pathname){
   case '/auth/v1/user':return json({id:userId},authStatus);
   case '/rest/v1/profiles':return json([{id:userId,company_id:T,role}]);
   case '/rest/v1/rpc/is_manager':return json(role==='manager');
   case '/rest/v1/rpc/current_company_id':return json(company);
   case '/rest/v1/clients':return json(client?[{id:C,company_name:'Example Ltd',status:'prospect',call_status:'not_contacted'}]:[]);
   case '/rest/v1/client_external_vacancies':return json(vacancy?[{id:V,client_id:C,title:'Engineer',source_url:'https://example.invalid/jobs',status:'verified',last_verified_at:new Date(Date.now()-10000).toISOString(),expires_at:new Date(Date.now()+(expired?-1000:3600000)).toISOString()}]:[]);
   case '/functions/v1/recruitment-intelligence-ai':return json(provider,status);
   default:throw Error('Unexpected endpoint');
  }
 };
 return {calls,fetcher};
}
const draft={client_id:C,vacancy_id:V,tone:'direct'};
async function run(t,m,body=draft,authorization='Bearer synthetic-session'){
 t.mock.method(globalThis,'fetch',m.fetcher);
 const res=response();await handler({method:'POST',headers:{authorization},body},res);return res;
}
test('reject missing authentication before network calls',async t=>{
 const m=mock(),res=await run(t,m,draft,'');assert.equal(res.statusCode,401);assert.equal(m.calls.length,0);
});
test('deny nonmanager and inconsistent workspace',async t=>{
 const m=mock({role:'partner'}),res=await run(t,m);assert.equal(res.statusCode,403);assert.ok(!m.calls.some(c=>c.path.includes('functions/v1')));
});
test('readiness returns only configuration booleans and invokes status action',async t=>{
 const m=mock({provider:{provider:'agnes',configured:true,feature_approved:true,governance_approved:false,ready:true,live_request_tested:false,secret:'synthetic-secret'}});
 const res=await run(t,m,{action:'status'});
 assert.equal(res.statusCode,200);
 assert.deepEqual(res.body,{configured:true,feature_approved:true,ready:true,live_request_tested:false});
 assert.equal(JSON.parse(m.calls.at(-1).body).action,'intelligence_outreach_status');
 assert.ok(!m.calls.some(c=>c.path.includes('clients')||c.path.includes('vacancies')));
});
test('missing client and expired evidence never reach Agnes',async t=>{
 const m=mock({expired:true}),res=await run(t,m);assert.equal(res.statusCode,409);assert.ok(!m.calls.some(c=>c.path.includes('functions/v1')));
});
test('valid evidence produces a reviewed-only Agnes draft and uses tenant filters',async t=>{
 const m=mock(),res=await run(t,m);
 assert.equal(res.statusCode,200);assert.equal('provider' in res.body,false);assert.equal(res.body.review_required,true);assert.equal(res.body.sent,false);
 assert.match(res.body.draft.message,/prefer not to receive further messages/);
 for(const path of ['/rest/v1/clients','/rest/v1/client_external_vacancies'])assert.equal(m.calls.find(c=>c.path===path).query.get('company_id'),'eq.'+T);
 assert.deepEqual(JSON.parse(m.calls.at(-1).body),{action:'intelligence_outreach',client_id:C,vacancy_id:V,tone:'direct'});
 assert.equal(m.calls.at(-1).headers.authorization,'Bearer synthetic-session');
 const repeat=response();await handler({method:'POST',headers:{authorization:'Bearer synthetic-session'},body:draft},repeat);
 assert.equal(repeat.statusCode,429);assert.equal(m.calls.filter(c=>c.path.includes('functions/v1')).length,1);
});

test('reject generation responses without explicit review and no-send flags',async t=>{
 const m=mock({userId:'00000000-0000-0000-0000-000000000005',provider:{...good,review_required:false}}),res=await run(t,m);
 assert.equal(res.statusCode,422);assert.equal('provider' in res.body,false);
});
