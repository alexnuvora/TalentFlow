import {createHash} from 'node:crypto';
export const terminalWebhookStatuses=Object.freeze(['bounced','failed','suppressed','complained']);
export const isUuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export const terminalEventSource='recruitment_delivery_webhook';
export const terminalEventType='campaign_delivery_terminal';
export function terminalEventId(company,providerId,status){
 const h=createHash('sha256').update(JSON.stringify(['vorlen-delivery-terminal-v1',company,providerId,status])).digest('hex');
 return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32);
}
// Evidence is written only by the signed webhook service after matching an existing tenant delivery audit.
// Query bounded deterministic IDs: never scan arbitrary note text or expose provider event data to browsers.
export async function readTerminalEvidence(company,providerId,rest){
 if(!isUuid(company)||!isUuid(providerId))throw Error('Invalid delivery identity.');
 const ids=terminalWebhookStatuses.map(s=>terminalEventId(company,providerId,s));
 const rows=await rest('client_contact_notes',{company_id:'eq.'+company,id:'in.('+ids.join(',')+')',note_type:'eq.'+terminalEventType,source:'eq.'+terminalEventSource,select:'id,company_id,client_id,note',limit:'5'});
 if(!Array.isArray(rows)||rows.length>4)throw Error('Delivery evidence unavailable.');
 const evidence=rows.flatMap(row=>{
  try{
   const n=JSON.parse(row.note);
   if(row.company_id!==company||!isUuid(row.client_id)||n.provider_id!==providerId||!terminalWebhookStatuses.includes(n.status)||row.id!==terminalEventId(company,providerId,n.status)||!Number.isFinite(Date.parse(n.occurred_at)))return [];
   return [{...n,client_id:row.client_id}];
  }catch{return []}
 });
 if(rows.length!==evidence.length)throw Error('Invalid terminal delivery evidence.');
 return evidence.sort((a,b)=>Date.parse(a.occurred_at)-Date.parse(b.occurred_at)||a.status.localeCompare(b.status))[0]||null;
}

// Identical identifiers to the existing campaign execution / mailbox monitor.
const uuidFromHash=h=>h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32);
export function automaticTrackingLinkId(company,client,outbound){
 return uuidFromHash(createHash('sha256').update(JSON.stringify(['vorlen-execution-v1','campaign-tracking-link',company,client,outbound])).digest('hex'));
}
export function deliveryTrackingStopId(company,client,outbound){
 return uuidFromHash(createHash('sha256').update('vorlen-monitor-stop-v1:'+company+':'+client+':'+outbound).digest('hex'));
}
