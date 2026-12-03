import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {deliveryWebhook} from '../supabase/functions/recruitment-delivery-webhook/handler.mjs';
import {stableId} from '../src/lib/campaignExecution.mjs';
import {deterministicStopId} from '../src/lib/mailboxMonitor.mjs';
import {automaticTrackingLinkId,deliveryTrackingStopId,readTerminalEvidence} from '../src/lib/delivery-events.mjs';
import {reconcileCampaignDelivery} from '../supabase/functions/recruitment-campaigns/reconcile-delivery.mjs';
import {refreshDelivery} from '../src/lib/delivery-status.mjs';
const [company,client,vacancy,providerId]=[1,2,3,4].map(n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'));
const key=Buffer.alloc(32,7),secret='whsec_'+key.toString('base64'),now=Date.parse('2026-12-03T10:00:00Z');
const approval={recipient:'test@example.com',subject:'Synthetic test',message:'Test body'};
function fixture(){
 const db={client_external_vacancies:[{id:vacancy,company_id:company,client_id:client}],clients:[{id:client,company_id:company}],outbound_deliveries:[{id:'audit',company_id:company,kind:'partner_client_email',provider:'resend',provider_message_id:providerId,status:'sent',recipient:approval.recipient,payload:{client_id:client,subject:approval.subject,message_text:approval.message},sent_at:'2026-12-03T09:59:00Z'}],staff_email_messages:[],staff_email_threads:[],client_contact_notes:[]};
 let reads=0,writes=0;
 const rest=async(table,p,options={})=>{
  if(options.method==='POST'){writes++;const row=JSON.parse(options.body);if(db[table].some(x=>x.id===row.id))return [];db[table].push(row);return [{id:row.id}]}
  reads++;assert.equal(p.company_id,'eq.'+company);
  const rows=db[table].filter(row=>Object.entries(p).every(([k,v])=>v.startsWith('eq.')?String(row[k])===v.slice(3):v.startsWith('in.(')?v.slice(4,-1).split(',').includes(row[k]):v==='is.null'?row[k]==null:true));
  if(options.method==='PATCH'){writes++;for(const row of rows)Object.assign(row,JSON.parse(options.body))}
  return rows.map(row=>({...row}));
 };
 const handler=deliveryWebhook({company,secret,rest,now:()=>now});
 const request=(status='bounced',overrides={},opts={})=>{
  const payload=JSON.stringify({type:'email.'+status,created_at:new Date(now).toISOString(),data:{email_id:providerId,from:'Vorlen <hello@vorlen.co.uk>',to:[approval.recipient],subject:approval.subject,...overrides}});
  const id=opts.id||'msg_test',timestamp=String(Math.floor(now/1000)+(opts.offset||0));
  const sig=createHmac('sha256',key).update(id+'.'+timestamp+'.'+payload).digest('base64');
  return new Request('https://example.invalid/webhook',{method:'POST',headers:{'svix-id':id,'svix-timestamp':timestamp,'svix-signature':opts.sig||'v1,'+sig},body:opts.tampered?payload+' ':payload});
 };
 return {db,rest,handler,request,reads:()=>reads,writes:()=>writes,reconcile:getEmail=>reconcileCampaignDelivery({company,client,vacancy,providerId,approval,rest,getEmail})};
}
test('signature validation rejects forged, altered and stale requests before database access',async()=>{
 const f=fixture();
 for(const opts of [{sig:'v1,bad'},{tampered:true},{offset:-301},{offset:301}])assert.equal((await f.handler(f.request('bounced',{},opts))).status,401);
 assert.equal(f.reads(),0);assert.equal(f.writes(),0);
 assert.equal((await f.handler(new Request('https://example.invalid'))).status,405);
});
test('unrelated sender and nonterminal event are ignored; mismatched audit fails closed',async()=>{
 const f=fixture();
 assert.equal((await f.handler(f.request('bounced',{from:'other@example.com'}))).status,200);
 assert.equal((await f.handler(f.request('delivered'))).status,200);
 assert.equal((await f.handler(f.request('bounced',{to:['wrong@example.com']}))).status,409);
 assert.equal(f.writes(),0);
});
test('early event returns retryable failure, then records once after audit exists',async()=>{
 const f=fixture(),audit=f.db.outbound_deliveries.pop();
 assert.equal((await f.handler(f.request())).status,503);
 assert.equal(f.writes(),0);f.db.outbound_deliveries.push(audit);
 assert.equal((await f.handler(f.request())).status,200);assert.equal((await f.handler(f.request())).status,200);
 assert.equal(f.db.client_contact_notes.length,1);
});
for(const status of ['bounced','failed','suppressed','complained']){
 test('signed '+status+' before mailbox creation survives later provider success and stops without invented Message-ID',async()=>{
  const f=fixture();assert.equal((await f.handler(f.request(status))).status,200);
  const result=await f.reconcile(async()=>{throw Error('Provider lookup should not run')});
  assert.equal(result.stopped,true);assert.equal(result.delivery_status,status);
  assert.equal(f.db.staff_email_messages[0].message_id,null);
  assert.equal(f.db.client_contact_notes.filter(x=>JSON.parse(x.note).event==='stopped').length,1);
  await f.handler(f.request(status));assert.equal(f.db.client_contact_notes.length,3);
 });
}
test('webhook after outbound creation updates status, ignores success and prevents later polling from undoing failure',async()=>{
 const f=fixture();const getEmail=async()=>({id:providerId,message_id:'<real@example.com>',last_event:'delivered',to:[approval.recipient],from:'hello@vorlen.co.uk',subject:approval.subject});
 await f.reconcile(getEmail);assert.equal(f.db.staff_email_messages[0].delivery_status,'delivered');
 assert.equal((await f.handler(f.request('complained'))).status,200);
 await f.handler(f.request('delivered'));
 assert.equal(f.db.staff_email_messages[0].delivery_status,'complained');
 assert.equal(f.db.client_contact_notes.filter(x=>JSON.parse(x.note).event==='stopped').length,1);
 assert.equal((await f.reconcile(getEmail)).stopped,true);
 assert.equal(f.db.client_contact_notes.filter(x=>JSON.parse(x.note).event==='stopped').length,1);
});
test('durable event wins even if a concurrent outbound row was not updated by webhook',async()=>{
 const f=fixture(),getEmail=async()=>({id:providerId,message_id:'<real@example.com>',last_event:'delivered',to:[approval.recipient],from:'hello@vorlen.co.uk',subject:approval.subject});
 await f.handler(f.request('failed'));
 assert.equal((await readTerminalEvidence(company,providerId,f.rest)).status,'failed');
 const r=await f.reconcile(getEmail);assert.equal(r.stopped,true);
 const old={...f.db.staff_email_messages[0],delivery_status:'delivered'};
 const refreshed=await refreshDelivery(old,{rest:f.rest,getEmail});
 assert.equal(refreshed.outbound.delivery_status,'failed');
});

test('webhook identifiers match the original deterministic campaign and monitor identifiers',()=>{
 assert.equal(automaticTrackingLinkId(company,client,providerId),stableId('campaign-tracking-link',company,client,providerId));
 assert.equal(deliveryTrackingStopId(company,client,providerId),deterministicStopId({company_id:company,client_id:client,outbound_id:providerId}));
});
test('oversized body and missing signature fail before any database access',async()=>{
 const f=fixture();
 const oversized=new Request('https://example.invalid/webhook',{method:'POST',body:'x'.repeat(65537)});
 assert.equal((await f.handler(oversized)).status,413);
 assert.equal((await f.handler(new Request('https://example.invalid/webhook',{method:'POST',body:'{}'}))).status,401);
 assert.equal(f.reads(),0);assert.equal(f.writes(),0);
});
