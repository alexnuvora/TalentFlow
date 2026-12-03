// Server-side delivery status handling. A terminal result is sticky, including across concurrent refreshes.
const terminal=new Set(['bounced','failed','suppressed','complained','rejected','undelivered','unsubscribed','canceled','cancelled']);
const known=new Set([...terminal,'sent','delivered','delivery_delayed','opened','clicked','scheduled','queued']);
const delivered=new Set(['delivered','opened','clicked']);
const normal=v=>typeof v==='string'?v.trim().toLowerCase():'';
export const terminalDelivery=v=>terminal.has(normal(v));
export const confirmedDelivery=v=>delivered.has(normal(v));
export function deliveryStatus(value){
 const status=normal(value);
 if(!known.has(status))throw Error('Unrecognised provider delivery status.');
 return status;
}
export const exactMessageId=v=>typeof v==='string'&&/^<[^<>\s]+>$/.test(v);
const address=v=>normal(String(v||'').match(/<([^<>]+)>$/)?.[1]||v);
export function validateProviderEmail(email,{providerId,recipient,subject,messageId}){
 if(email?.id!==providerId||!Array.isArray(email.to)||email.to.length!==1||address(email.to[0])!==address(recipient)||address(email.from)!=='hello@vorlen.co.uk'||email.subject!==subject||(email.cc||[]).length||(email.bcc||[]).length)throw Error('Provider message identity unavailable.');
 const status=deliveryStatus(email.last_event);
 if(messageId&&email.message_id!==messageId&&!(terminalDelivery(status)&&!email.message_id))throw Error('Provider message identity changed.');
 if(!exactMessageId(email.message_id)&&!terminalDelivery(status))throw Error('Provider Message-ID unavailable.');
 return status;
}
export async function retrieveProviderEmail(id,key,signal){
 if(!key)throw Error('Delivery retrieval not configured.');
 const timeout=AbortSignal.timeout(5000);
 const r=await fetch('https://api.resend.com/emails/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+key},redirect:'error',signal:signal?AbortSignal.any([signal,timeout]):timeout});
 if(!r.ok)throw Error('Delivery retrieval unavailable.');
 return r.json();
}
// Refresh an existing outbound record, without allowing an old concurrent response to overwrite a terminal result.
export async function refreshDelivery(out,{rest,getEmail,email}){
 if(out?.direction!=='outbound'||out.provider!=='resend')return {outbound:out,verified:true};
 if(terminalDelivery(out.delivery_status))return {outbound:out,verified:true};
 if(!out.provider_email_id||!Array.isArray(out.recipients)||out.recipients.length!==1)throw Error('Provider delivery identity unavailable.');
 const remote=email||await getEmail(out.provider_email_id);
 const status=validateProviderEmail(remote,{providerId:out.provider_email_id,recipient:out.recipients[0],subject:out.subject,messageId:out.message_id});
 const scope={company_id:'eq.'+out.company_id,id:'eq.'+out.id,provider:'eq.resend',provider_email_id:'eq.'+out.provider_email_id,direction:'eq.outbound'};
 const patch={delivery_status:status};
 if(!out.message_id&&exactMessageId(remote.message_id))patch.message_id=remote.message_id;
 // Compare and set. Even if the status is unchanged, re-read on a lost race.
 let observed=out;
 for(let attempt=0;attempt<3;attempt++){
  const rows=await rest('staff_email_messages',{...scope,delivery_status:observed.delivery_status==null?'is.null':'eq.'+observed.delivery_status,select:'id,delivery_status,message_id'},{method:'PATCH',headers:{prefer:'return=representation'},body:JSON.stringify(patch)});
  if(rows.length===1)return {outbound:{...out,...rows[0]},verified:true};
  const current=await rest('staff_email_messages',{...scope,select:'id,delivery_status,message_id',limit:'2'});
  if(current.length!==1)break;
  if(terminalDelivery(current[0].delivery_status))return {outbound:{...out,...current[0]},verified:true};
  // A known terminal observation must win over a concurrent nonterminal update.
  // Nonterminal stale observations never overwrite newer delivery evidence.
  if(!terminalDelivery(status))break;
  observed={...out,...current[0]};
 }
 throw Error('Concurrent delivery refresh requires retry.');
}
