import {readTerminalEvidence} from './lib/delivery-events.mjs';
import {terminalDelivery,validateProviderEmail,refreshDelivery} from './lib/delivery-status.mjs';
import {stableId} from './lib/campaignExecution.mjs';
import {deterministicStopId,classifyInbound} from './lib/mailboxMonitor.mjs';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const exactId=v=>typeof v==='string'&&/^<[^<>\s]+>$/.test(v);
const lower=v=>String(v||'').trim().toLowerCase();
const fields='id,company_id,thread_id,provider,provider_email_id,message_id,in_reply_to,references_header,direction,sender,recipients,subject,sent_at,received_at,delivery_status,raw_headers';
const recipientMatch=(a,b)=>Array.isArray(a)&&a.length===1&&lower(a[0])===lower(b);
export async function reconcileCampaignDelivery({company,client,vacancy,providerId,approval,rest,getEmail}){
 if(![company,client,vacancy,providerId].every(uuid)||!approval?.recipient||!approval?.subject||typeof approval.message!=='string')throw Error('Invalid delivery reconciliation context.');
 const tenant={company_id:'eq.'+company};
 const [d,...other]=await rest('outbound_deliveries',{...tenant,kind:'eq.partner_client_email',provider:'eq.resend',provider_message_id:'eq.'+providerId,status:'eq.sent',recipient:'eq.'+approval.recipient,select:'id,company_id,provider_message_id,recipient,payload,sent_at',limit:'2'});
 if(!d||other.length||d.company_id!==company||d.payload?.client_id!==client||d.payload.subject!==approval.subject||d.payload.message_text!==approval.message||!Number.isFinite(Date.parse(d.sent_at)))throw Error('Exact delivery audit unavailable.');
 const insert=(table,row)=>rest(table,{on_conflict:'id',select:'id'},{method:'POST',headers:{prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify(row)});
 let initialEmail;
 let rows=await rest('staff_email_messages',{...tenant,provider_email_id:'eq.'+providerId,provider:'eq.resend',direction:'eq.outbound',select:fields,limit:'2'});
 if(rows.length>1)throw Error('Ambiguous outbound record.');
 if(!rows.length){
  const evidence=await readTerminalEvidence(company,providerId,rest);
  if(evidence&&evidence.client_id!==client)throw Error('Delivery evidence client mismatch.');
  // A verified terminal webhook may predate mailbox creation or the retrieval API may no longer expose it.
  const email=evidence?{}:await getEmail(providerId);initialEmail=evidence?undefined:email;
  const status=evidence?.status||validateProviderEmail(email,{providerId,recipient:approval.recipient,subject:approval.subject});
  const threadId=stableId('campaign-email-thread',company,providerId),messageId=stableId('campaign-email-message',company,providerId);
  await insert('staff_email_threads',{id:threadId,company_id:company,client_id:client,subject:approval.subject,normalized_subject:lower(approval.subject),last_message_at:d.sent_at,last_message_preview:approval.message.slice(0,220),message_count:1,unread_count:0});
  const thread=await rest('staff_email_threads',{...tenant,id:'eq.'+threadId,client_id:'eq.'+client,select:'id',limit:'1'});
  if(thread.length!==1)throw Error('Thread linkage unavailable.');
  await insert('staff_email_messages',{id:messageId,company_id:company,thread_id:threadId,provider:'resend',provider_email_id:providerId,message_id:exactId(email.message_id)?email.message_id:null,direction:'outbound',sender:'hello@vorlen.co.uk',recipients:[approval.recipient],subject:approval.subject,text_body:typeof email.text==='string'?email.text:approval.rendered||approval.message,sent_at:d.sent_at,is_read:true,delivery_status:status,mailbox_email:'hello@vorlen.co.uk',folder:'SENT',raw_headers:exactId(email.message_id)?{'message-id':email.message_id}:{}});
  rows=await rest('staff_email_messages',{...tenant,provider_email_id:'eq.'+providerId,provider:'eq.resend',direction:'eq.outbound',select:fields,limit:'2'});
 }
 let out=rows[0];
 if(rows.length!==1||!out||out.company_id!==company||!uuid(out.id)||(!exactId(out.message_id)&&!terminalDelivery(out.delivery_status))||!recipientMatch(out.recipients,approval.recipient)||lower(out.sender)!=='hello@vorlen.co.uk'||out.subject!==approval.subject||!uuid(out.thread_id))throw Error('Outbound identity unavailable.');
 const threads=await rest('staff_email_threads',{...tenant,id:'eq.'+out.thread_id,client_id:'eq.'+client,select:'id',limit:'1'});
 if(threads.length!==1)throw Error('Client thread unavailable.');
 // Existing accepted records must refresh the provider outcome before follow-up review.
 if(!terminalDelivery(out.delivery_status))out=(await refreshDelivery(out,{rest,getEmail,email:initialEmail})).outbound;
 const links=await rest('client_contact_notes',{...tenant,client_id:'eq.'+client,note_type:'eq.campaign_tracking',source:'eq.recruitment_intelligence',select:'note',limit:'1000'});
 if(links.length>=1000)throw Error('Tracking history capacity reached.');
 const events=links.map(x=>{try{return JSON.parse(x.note)}catch{return null}}).filter(x=>x?.outbound_id===out.id);
 if(events.some(x=>x.vacancy_id!==vacancy))throw Error('Conflicting tracking linkage.');
 if(!events.some(x=>x.event==='linked'))await insert('client_contact_notes',{id:stableId('campaign-tracking-link',company,client,out.id),company_id:company,client_id:client,note_type:'campaign_tracking',source:'recruitment_intelligence',note:JSON.stringify({event:'linked',outbound_id:out.id,vacancy_id:vacancy})});
 if(events.some(x=>x.event==='stopped'))return {stopped:true,outbound_id:out.id,delivery_status:out.delivery_status};
 if(terminalDelivery(out.delivery_status)){
  await insert('client_contact_notes',{id:deterministicStopId({company_id:company,client_id:client,outbound_id:out.id}),company_id:company,client_id:client,note_type:'campaign_tracking',source:'recruitment_intelligence',note:JSON.stringify({event:'stopped',outbound_id:out.id,vacancy_id:vacancy,reason:'Delivery stopped: '+out.delivery_status,classification:'terminal_delivery',delivery_status:out.delivery_status})});
  return {stopped:true,outbound_id:out.id,delivery_status:out.delivery_status};
 }
 const [same,direct]=await Promise.all([
  rest('staff_email_messages',{...tenant,thread_id:'eq.'+out.thread_id,direction:'eq.inbound',select:fields,limit:'1000'}),
  rest('staff_email_messages',{...tenant,in_reply_to:'eq.'+out.message_id,direction:'eq.inbound',select:fields,limit:'1000'})
 ]);
 const kinds=[...same,...direct].map(m=>classifyInbound(out,m)).filter(Boolean);
 if(kinds.length){
  const classification=kinds.includes('possible_delivery_failure')?'possible_delivery_failure':kinds.includes('linked_inbound')?'linked_inbound':'automatic_response';
  await insert('client_contact_notes',{id:deterministicStopId({company_id:company,client_id:client,outbound_id:out.id}),company_id:company,client_id:client,note_type:'campaign_tracking',source:'recruitment_intelligence',note:JSON.stringify({event:'stopped',outbound_id:out.id,vacancy_id:vacancy,reason:'Linked inbound message; review inbox',classification})});
  return {stopped:true,outbound_id:out.id,delivery_status:out.delivery_status};
 }
 if(same.length>=1000||direct.length>=1000)throw Error('Reply scan incomplete.');
 return {stopped:false,outbound_id:out.id,delivery_status:out.delivery_status};
}
