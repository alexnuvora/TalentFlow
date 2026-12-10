// Browser-only test fixtures; no live Supabase or AI credentials.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:4173',backend='https://fixture.supabase.co';
const company='00000000-0000-4000-8000-000000000001',uid='00000000-0000-4000-8000-000000000002',client='00000000-0000-4000-8000-000000000003',vacancy='00000000-0000-4000-8000-000000000004';
const user={id:uid,aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const exp=Math.floor(Date.now()/1000)+3600;
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const session={access_token:encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:uid,aud:'authenticated',role:'authenticated',exp})+'.synthetic',refresh_token:'synthetic',token_type:'bearer',expires_in:3600,expires_at:exp,user};
const signal={id:vacancy,client_id:client,title:'Fixture Engineer',location:'Manchester',source_url:'https://example.invalid/jobs',source_domain:'example.invalid',evidence_excerpt:'Synthetic vacancy evidence for browser testing only.',status:'verified',last_verified_at:new Date(Date.now()-60000).toISOString(),expires_at:new Date(Date.now()+3600000).toISOString()};
const readiness={configured:true,feature_approved:true,ready:true,live_request_tested:false};
const browser=await chromium.launch({headless:true});
const target=origin+'/dashboard/recruitment-intelligence';
async function fixture(viewport,authenticated,empty=false){
 const context=await browser.newContext({viewport,serviceWorkers:'block'});
 await context.routeWebSocket('**/*',ws=>ws.close());
 if(authenticated)await context.addInitScript(s=>{localStorage.setItem('sb-fixture-auth-token',JSON.stringify(s));},session);
 const actions=[];
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  const reply=(data,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS, HEAD','access-control-allow-headers':'*','access-control-expose-headers':'content-range','content-range':'0-0/1'},body:JSON.stringify(data)});
  if(url.origin===origin){
   if(url.pathname==='/api/outreach-draft'){
    const body=request.postDataJSON();actions.push(body);
    if(body.action==='status')return reply(readiness);
    return reply({review_required:true,sent:false,draft:{subject:'Recruitment support for Fixture Engineer',message:'Hello, Fixture Ltd — synthetic browser fixture. No email has been sent.'}});
   }
   if(url.pathname.startsWith('/api/'))return reply({error:'No live operations in browser fixtures'},503);
   return route.continue();
  }
  if(url.origin!==backend)return route.abort();
  if(request.method()==='OPTIONS')return reply(null,204);
  const path=url.pathname;
  if(path==='/auth/v1/user')return reply(user);
  if(path==='/rest/v1/profiles')return reply([{id:uid,role:'manager',company_id:company,full_name:'Fixture manager'}]);
  if(path==='/rest/v1/clients')return reply(empty?[]:[{id:client,company_id:company,company_name:'Fixture Ltd',status:'prospect',call_status:'not_contacted',website:'https://example.invalid'}]);
  if(path==='/rest/v1/client_external_vacancies')return reply([signal]);
  if(path.endsWith('/rpc/current_subscription_snapshot'))return reply({status:'active',features:{}});
  if(path.endsWith('/rpc/candidate_processing_allowed')||path.endsWith('/rpc/has_candidate_data_access'))return reply(true);
  if(path.endsWith('/rpc/current_company_id'))return reply(company);
  if(path.includes('/rpc/'))return reply(0);
  return reply([]);
 });
 return {context,page:await context.newPage(),actions};
}
async function heading(page,name){await page.getByRole('heading',{name,exact:true}).first().waitFor({timeout:20000});}
async function checkWidth(page,label){
 const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:window.innerWidth}));
 assert.ok(size.scroll<=size.viewport+2,label+' horizontal overflow: '+JSON.stringify(size));
}
try{
 const anonymous=await fixture({width:1280,height:800},false);
 await anonymous.page.goto(target);
 await anonymous.page.waitForURL(/\/login\?redirect=/,{timeout:20000});
 await anonymous.context.close();
 console.log('PASS unauthenticated dashboard redirects to sign-in');
 const empty=await fixture({width:390,height:844},true,true);
 await empty.page.goto(target);
 await empty.page.getByText('No matching opportunities.',{exact:false}).waitFor();
 await empty.page.getByRole('button',{name:'Check AI readiness',exact:true}).click();
 await empty.page.getByText('Configuration checks passed. Live generation has not been tested.',{exact:true}).waitFor();
 assert.deepEqual(empty.actions,[{action:'status'}]);
 await empty.context.close();
 console.log('PASS readiness check with empty vacancy queue');
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const {context,page,actions}=await fixture(viewport,true);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(target);
  await heading(page,'Recruitment intelligence');await heading(page,'Fixture Ltd');
  await checkWidth(page,'Opportunities '+viewport.width);
  await page.getByRole('button',{name:'Prepare draft',exact:true}).click();
  await heading(page,'AI writing assistant');
  assert.equal(await page.getByRole('button',{name:'Generate AI draft',exact:true}).isEnabled(),false);
  await page.getByRole('button',{name:'Check AI readiness',exact:true}).click();
  await page.getByText('Configuration checks passed. Live generation has not been tested.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Generate AI draft',exact:true}).click();
  await page.getByText('I reviewed this wording against the vacancy evidence. This is not approval to send.',{exact:true}).waitFor();
  const copy=page.getByRole('button',{name:'Copy reviewed draft',exact:true});
  assert.equal(await copy.isEnabled(),false);
  await page.getByText('I reviewed this wording against the vacancy evidence. This is not approval to send.',{exact:true}).click();
  assert.equal(await copy.isEnabled(),true);
  assert.equal(actions.length,2);assert.equal(actions[0].action,'status');assert.equal(actions[1].client_id,client);assert.equal(actions[1].vacancy_id,vacancy);
  for(const [tab,title] of [['Research & contacts','Live research'],['Campaigns & delivery','Campaign planning'],['Talent sourcing','External talent sourcing'],['Meetings & reporting','Prospect responses and employer meetings']]){
   await page.getByRole('button',{name:tab,exact:true}).click();
   await heading(page,title);await checkWidth(page,tab+' '+viewport.width);
  }
  assert.doesNotMatch(await page.locator('body').innerText(),/\bagnes\b/i);
  assert.deepEqual(errors,[]);
  console.log('PASS synthetic manager workspace, all five sections, Agnes draft review and viewport '+viewport.width);
  await context.close();
 }
}finally{await browser.close()}
