import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/site-analytics.mjs';
test('employer and contact enquiries reach the aggregate RPC; invalid origins and pages are rejected',async()=>{
 const originalFetch=globalThis.fetch,keys=['VITE_SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','VITE_SUPABASE_ANON_KEY'];
 const previous=Object.fromEntries(keys.map(k=>[k,process.env[k]])),calls=[];
 try{
  Object.assign(process.env,{VITE_SUPABASE_URL:'https://analytics-fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture-service',VITE_SUPABASE_ANON_KEY:'fixture-anon'});
  globalThis.fetch=async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return new Response(url.endsWith('check_application_rate_limit')?'true':'null',{status:200});};
  const post=async(page,origin='https://www.vorlen.co.uk')=>{
   let result;const res={setHeader(){},end(value){result=JSON.parse(value)}};
   await handler({method:'POST',headers:{origin,'content-type':'application/json','sec-fetch-site':'same-origin'},body:{event:'employer_enquiry',page,source:'linkedin'}},res);
   return {status:res.statusCode,result};
  };
  assert.equal((await post('/employers')).status,200);
  assert.equal((await post('/contact')).status,200);
  assert.deepEqual(calls.filter(x=>x.url.endsWith('record_site_analytics')).map(x=>x.body),[{p_page:'/employers',p_source:'linkedin',p_event:'employer_enquiry'},{p_page:'/contact',p_source:'linkedin',p_event:'employer_enquiry'}]);
  assert.equal((await post('/careers')).status,400);
  assert.equal((await post('/employers','https://preview.vercel.app')).status,403);
  assert.equal(calls.length,4);
 }finally{globalThis.fetch=originalFetch;for(const k of keys){if(previous[k]===undefined)delete process.env[k];else process.env[k]=previous[k];}}
});
