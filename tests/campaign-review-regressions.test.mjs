import test from 'node:test';import assert from 'node:assert/strict';
import {trackingAfterSync,inboundReceiptFilter} from '../server/tracking-after-sync.mjs';
import {stopTrackedReplies} from '../server/stop-tracked-replies.mjs';
import {monitorDecision} from '../src/lib/mailboxMonitor.mjs';
import {reconcileCampaignDelivery} from '../supabase/functions/recruitment-campaigns/reconcile-delivery.mjs';
const [company,client,vacancy,providerId]=[1,2,3,4].map(n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'));
test('500 completed campaigns cannot turn successful inbox synchronization into failure',async()=>{
 const notes=Array.from({length:1000},(_,i)=>({company_id:company,client_id:client,note:JSON.stringify({event:i%2?'linked':'stopped',outbound_id:providerId,vacancy_id:vacancy})}));
 const result=await trackingAfterSync(()=>stopTrackedReplies(company,async()=>notes));
 assert.equal(result.status,'incomplete');assert.match(result.warning,/Inbox synchronization succeeded/);
});
test('monitor queries recorded receipt time and stops on reply with earlier sender date',()=>{
 const sent_at='2026-12-03T02:27:46Z',received_at='2026-12-03T03:09:16Z',message_id='<original@example.com>';
 const filter=inboundReceiptFilter(Date.parse(sent_at));assert.match(filter.or,/received_at.gte./);assert.match(filter.or,/received_at.is.null,sent_at.gte./);
 const outbound={company_id:company,direction:'outbound',thread_id:'thread',message_id,sent_at,recipients:['test@example.com']};
 const inbound={company_id:company,direction:'inbound',thread_id:'other',in_reply_to:message_id,sent_at:'2026-12-02T01:00:00Z',received_at,sender:'test@example.com'};
 assert.equal(monitorDecision({outbound,inbound:[inbound],link:{},scanComplete:true}).state,'stopped');
});
test('accepted delivery creates real Message-ID and tracking link once; reply stops on later reconciliation',async()=>{
 const approval={recipient:'test@example.com',subject:'Test',message:'Sample body',rendered:'Sample rendered'};
 const sent_at='2026-12-03T02:27:46Z',message_id='<actual@example.com>';
 const db={staff_email_threads:[],staff_email_messages:[],client_contact_notes:[],outbound_deliveries:[{company_id:company,provider_message_id:providerId,recipient:approval.recipient,payload:{client_id:client,subject:approval.subject,message_text:approval.message},sent_at}]};
 const rest=async(table,params,options)=>{
  if(options?.method==='POST'){const row=JSON.parse(options.body);if(db[table].some(x=>x.id===row.id))return [];db[table].push(row);return [{id:row.id}]}
  assert.equal(params.company_id,'eq.'+company);
  return db[table].filter(row=>Object.entries(params).filter(([k,v])=>v.startsWith('eq.')&&Object.hasOwn(row,k)).every(([k,v])=>String(row[k])===v.slice(3)));
 };
 let gets=0;const input={company,client,vacancy,providerId,approval,rest,getEmail:async()=>{gets++;return {id:providerId,message_id,to:[approval.recipient],from:'Vorlen <hello@vorlen.co.uk>',subject:approval.subject}}};
 await assert.rejects(()=>reconcileCampaignDelivery({...input,getEmail:async()=>({id:providerId})}));assert.equal(db.staff_email_messages.length,0);
 const first=await reconcileCampaignDelivery(input);assert.equal(first.stopped,false);assert.equal(db.staff_email_messages[0].message_id,message_id);assert.equal(db.client_contact_notes.length,1);
 await reconcileCampaignDelivery(input);assert.equal(gets,1);assert.equal(db.staff_email_threads.length,1);assert.equal(db.client_contact_notes.length,1);
 db.staff_email_messages.push({id:'reply',company_id:company,thread_id:'other',direction:'inbound',in_reply_to:message_id,sent_at:'2026-12-02T00:00:00Z',received_at:'2026-12-03T03:09:16Z'});
 const stopped=await reconcileCampaignDelivery(input);assert.equal(stopped.stopped,true);assert.equal(db.client_contact_notes.length,2);
 await reconcileCampaignDelivery(input);assert.equal(db.client_contact_notes.length,2);
});
