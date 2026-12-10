import {terminalWebhookStatuses,isUuid,terminalEventId,terminalEventSource,terminalEventType,automaticTrackingLinkId,deliveryTrackingStopId} from './lib/delivery-events.mjs';
import {persistDeliveryStatus,terminalDelivery} from './lib/delivery-status.mjs';
import {verifyDeliverySignature,boundedBody} from './verify.mjs';
const response=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const address=v=>typeof v==='string'?(v.match(/<([^<>]+)>$/)?.[1]||v).trim().toLowerCase():'';
const fields='id,company_id,thread_id,provider,provider_email_id,direction,sender,recipients,subject,delivery_status,message_id';
export function deliveryWebhook({company,secret,rest,now=()=>Date.now()}){
 return async req=>{
  if(req.method!=='POST')return response(405,{error:'Method not allowed'});
  if(!isUuid(company)||!secret)return response(503,{error:'Delivery webhook not configured'});
  let raw;
  try{raw=await boundedBody(req)}catch{return response(413,{error:'Request too large'})}
  try{if(!verifyDeliverySignature(raw,req.headers,secret,now()))return response(401,{error:'Invalid signature'})}catch{return response(503,{error:'Delivery webhook not configured'})}
  let event;
  try{event=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))}catch{return response(400,{error:'Invalid payload'})}
  const status=typeof event?.type==='string'&&event.type.startsWith('email.')?event.type.slice(6):'';
  if(!terminalWebhookStatuses.includes(status))return response(200,{ok:true,ignored:true});
  const d=event.data;
  if(!d||!isUuid(d.email_id)||!Array.isArray(d.to)||d.to.length!==1||typeof d.to[0]!=='string'||d.to[0].length>320||!address(d.to[0])||typeof d.subject!=='string'||d.subject.length>998||!Number.isFinite(Date.parse(event.created_at)))return response(400,{error:'Invalid delivery metadata'});
  // This endpoint is dedicated to Vorlen's sender and workspace. Unrelated sender traffic has no effect.
  if(address(d.from)!=='hello@vorlen.co.uk')return response(200,{ok:true,ignored:true});
  const tenant={company_id:'eq.'+company};
  try{
   const audit=await rest('outbound_deliveries',{...tenant,kind:'eq.partner_client_email',provider:'eq.resend',provider_message_id:'eq.'+d.email_id,status:'eq.sent',select:'company_id,recipient,payload,sent_at',limit:'2'});
   // Provider may emit a terminal event before the send audit commits. Retry rather than acknowledge loss.
   if(audit.length!==1)return response(503,{error:'Delivery audit not yet available'});
   const a=audit[0],client=a.payload?.client_id;
   if(a.company_id!==company||!isUuid(client)||address(a.recipient)!==address(d.to[0])||a.payload.subject!==d.subject||!Number.isFinite(Date.parse(a.sent_at)))return response(409,{error:'Delivery identity mismatch'});
   const clients=await rest('clients',{...tenant,id:'eq.'+client,select:'id',limit:'2'});
   if(clients.length!==1)return response(409,{error:'Delivery client unavailable'});
   const id=terminalEventId(company,d.email_id,status);
   const note={provider_id:d.email_id,status,occurred_at:new Date(event.created_at).toISOString(),event_id:req.headers.get('svix-id')};
   // Durable terminal evidence first. A retry after a partial write is safe. Store no raw payload or email body.
   await rest('client_contact_notes',{on_conflict:'id',select:'id'},{method:'POST',headers:{prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify({id,company_id:company,client_id:client,note_type:terminalEventType,source:terminalEventSource,note:JSON.stringify(note),created_by:null})});
   const rows=await rest('staff_email_messages',{...tenant,provider:'eq.resend',provider_email_id:'eq.'+d.email_id,direction:'eq.outbound',select:fields,limit:'2'});
   if(rows.length>1)return response(409,{error:'Ambiguous outbound record'});
   if(rows.length===1){
    const out=rows[0];
    if(out.company_id!==company||!isUuid(out.thread_id)||!isUuid(out.id)||out.provider_email_id!==d.email_id||out.subject!==d.subject||address(out.sender)!=='hello@vorlen.co.uk'||out.recipients?.length!==1||address(out.recipients[0])!==address(a.recipient))return response(409,{error:'Outbound identity mismatch'});
    const threads=await rest('staff_email_threads',{...tenant,id:'eq.'+out.thread_id,client_id:'eq.'+client,select:'id',limit:'2'});
    if(threads.length!==1)return response(409,{error:'Outbound thread mismatch'});
    const updated=terminalDelivery(out.delivery_status)?out:await persistDeliveryStatus(out,status,rest);
    // A campaign-created link has a deterministic ID. Stop it immediately when it already exists.
    // Manually linked or not-yet-created records remain protected by the durable terminal evidence.
    const linkId=automaticTrackingLinkId(company,client,out.id);
    const links=await rest('client_contact_notes',{...tenant,client_id:'eq.'+client,id:'eq.'+linkId,note_type:'eq.campaign_tracking',source:'eq.recruitment_intelligence',select:'id,note',limit:'2'});
    if(links.length>1)return response(409,{error:'Ambiguous tracking link'});
    if(links.length===1){
     let link;try{link=JSON.parse(links[0].note)}catch{return response(409,{error:'Invalid tracking link'})}
     if(links[0].id!==linkId||link.event!=='linked'||link.outbound_id!==out.id||!isUuid(link.vacancy_id))return response(409,{error:'Invalid tracking link'});
     const vacancies=await rest('client_external_vacancies',{...tenant,client_id:'eq.'+client,id:'eq.'+link.vacancy_id,select:'id',limit:'2'});
     if(vacancies.length!==1)return response(409,{error:'Tracking vacancy unavailable'});
     await rest('client_contact_notes',{on_conflict:'id',select:'id'},{method:'POST',headers:{prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify({id:deliveryTrackingStopId(company,client,out.id),company_id:company,client_id:client,note_type:'campaign_tracking',source:'recruitment_intelligence',note:JSON.stringify({event:'stopped',outbound_id:out.id,vacancy_id:link.vacancy_id,reason:'Delivery stopped: '+updated.delivery_status,classification:'terminal_delivery',delivery_status:updated.delivery_status}),created_by:null})});
    }
   }
   // Existing automatic links stop immediately; reconciliation / monitor consumes retained evidence for other links.
   return response(200,{ok:true,recorded:true});
  }catch{return response(503,{error:'Delivery event processing unavailable'})}
 };
}
