import test from 'node:test';
import assert from 'node:assert/strict';
import {terminalDelivery,refreshDelivery} from '../src/lib/delivery-status.mjs';
import {followupState} from '../src/lib/followupState.mjs';
import {monitorDecision} from '../src/lib/mailboxMonitor.mjs';
import {reconcileCampaignDelivery} from '../supabase/functions/recruitment-campaigns/reconcile-delivery.mjs';
const [company,client,vacancy,providerId]=[1,2,3,4].map(n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'));
const approval={recipient:'test@example.com',subject:'Synthetic test',message:'Synthetic message',rendered:'Synthetic message'};
function fixture(event='delivered',withId=true){
 const db={outbound_deliveries:[{id:'delivery',company_id:company,kind:'partner_client_email',provider:'resend',provider_message_id:providerId,recipient:approval.recipient,status:'sent',payload:{client_id:client,subject:approval.subject,message_text:approval.message},sent_at:'2026-12-03T02:27:46Z'}],staff_email_threads:[],staff_email_messages:[],client_contact_notes:[]};
 let state=event,reads=0,available=true;
 const rest=async(table,params,options)=>{
  if(options?.method==='POST'){const row=JSON.parse(options.body);if(db[table].some(x=>x.id===row.id))return [];db[table].push(row);return [{id:row.id}]}
  assert.equal(params.company_id,'eq.'+company);
  const matched=db[table].filter(row=>Object.entries(params).filter(([k,v])=>v.startsWith('eq.')||v==='is.null').every(([k,v])=>v==='is.null'?row[k]==null:String(row[k])===v.slice(3)));
  if(options?.method==='PATCH'){for(const row of matched)Object.assign(row,JSON.parse(options.body));}
  return matched.map(row=>({...row}));
 };
 const getEmail=async()=>{reads++;if(!available)throw Error('Provider unavailable');return {id:providerId,message_id:withId?'<actual@example.com>':null,last_event:state,to:[approval.recipient],from:'Vorlen <hello@vorlen.co.uk>',subject:approval.subject}};
 const run=()=>reconcileCampaignDelivery({company,client,vacancy,providerId,approval,rest,getEmail});
 return {db,rest,getEmail,run,setStatus:v=>state=v,setAvailable:v=>available=v,reads:()=>reads};
}
for(const event of ['bounced','failed','suppressed','complained']){
 test('initial '+event+' preserves actual delivery status and creates exactly one permanent stop',async()=>{
  const f=fixture(event,event!=='suppressed');
  const first=await f.run();assert.equal(first.stopped,true);assert.equal(first.delivery_status,event);
  const out=f.db.staff_email_messages[0];assert.equal(out.delivery_status,event);assert.equal(out.message_id,event==='suppressed'?null:'<actual@example.com>');
  assert.equal(f.db.client_contact_notes.filter(x=>JSON.parse(x.note).event==='stopped').length,1);
  assert.equal(monitorDecision({outbound:out,link:{},scanComplete:true}).state,'stopped');
  f.setStatus('delivered');assert.equal((await f.run()).stopped,true);assert.equal(out.delivery_status,event);
  assert.equal(f.db.client_contact_notes.length,2);
 });
 test('later '+event+' detected on refresh of existing outbound',async()=>{
  const f=fixture();assert.equal((await f.run()).stopped,false);const before=f.reads();
  f.setStatus(event);assert.equal((await f.run()).stopped,true);assert.ok(f.reads()>before);
  assert.equal(f.db.staff_email_messages.length,1);assert.equal(f.db.staff_email_messages[0].delivery_status,event);
  assert.equal(f.db.client_contact_notes.filter(x=>JSON.parse(x.note).event==='stopped').length,1);
 });
}
test('unavailable and unconfirmed provider statuses never permit follow-up review',async()=>{
 const f=fixture('sent');await f.run();const out=f.db.staff_email_messages[0];
 for(const status of ['sent','delivery_delayed','scheduled','queued','unknown'])assert.equal(followupState({outbound:{...out,delivery_status:status},providerStatusVerified:true}).state,'held');
 assert.equal(followupState({outbound:{...out,delivery_status:'delivered'}}).state,'held');
 f.setAvailable(false);await assert.rejects(f.run());assert.equal(f.db.staff_email_messages.length,1);
});
test('compare-and-set protects terminal failure against concurrent stale successful lookup',async()=>{
 const f=fixture('delivered');await f.run();const stale={...f.db.staff_email_messages[0]};f.db.staff_email_messages[0].delivery_status='complained';
 const result=await refreshDelivery(stale,{rest:f.rest,getEmail:f.getEmail});
 assert.equal(result.outbound.delivery_status,'complained');assert.equal(f.db.staff_email_messages[0].delivery_status,'complained');
 assert.equal(terminalDelivery(result.outbound.delivery_status),true);
});

test('terminal observation survives a concurrent nonterminal update',async()=>{
 const f=fixture('sent');await f.run();const stale={...f.db.staff_email_messages[0]};
 f.db.staff_email_messages[0].delivery_status='delivered';f.setStatus('bounced');
 const result=await refreshDelivery(stale,{rest:f.rest,getEmail:f.getEmail});
 assert.equal(result.outbound.delivery_status,'bounced');assert.equal(f.db.staff_email_messages[0].delivery_status,'bounced');
});
