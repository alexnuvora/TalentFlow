import {createHash} from 'node:crypto';
import {linkedReply,followupState} from './followupState.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function trackingEvents(rows){
 const byKey=new Map();
 for(const row of rows){
  try{
   const e=JSON.parse(row.note);
   if(!uuid(row.company_id)||!uuid(row.client_id)||!uuid(e.outbound_id)||!uuid(e.vacancy_id)||!['linked','stopped'].includes(e.event))continue;
   const key=[row.company_id,row.client_id,e.outbound_id].join(':');
   const prev=byKey.get(key)||{company_id:row.company_id,client_id:row.client_id,outbound_id:e.outbound_id,vacancy_id:e.vacancy_id,linked:false,stopped:false,conflict:false};
   if(prev.vacancy_id!==e.vacancy_id)prev.conflict=true;
   prev.linked ||= e.event==='linked';prev.stopped ||= e.event==='stopped';byKey.set(key,prev);
  }catch{}
 }
 return [...byKey.values()].filter(x=>x.linked).sort((a,b)=>a.outbound_id.localeCompare(b.outbound_id));
}
export function deterministicStopId(link){
 const hex=createHash('sha256').update('vorlen-monitor-stop-v1:'+link.company_id+':'+link.client_id+':'+link.outbound_id).digest('hex');
 return hex.slice(0,8)+'-'+hex.slice(8,12)+'-5'+hex.slice(13,16)+'-a'+hex.slice(17,20)+'-'+hex.slice(20,32);
}
export function classifyInbound(outbound,message){
 if(!linkedReply(outbound,message))return null;
 const delivery=String(message.delivery_status||'').toLowerCase();
 const sender=String(message.sender||'').toLowerCase();
 if(['failed','bounced','rejected','undelivered'].includes(delivery)||/(^|[<\s])(?:mailer-daemon|postmaster)@/.test(sender))return 'possible_delivery_failure';
 const raw=message.raw_headers&&typeof message.raw_headers==='object'?message.raw_headers:{};
 const auto=Object.entries(raw).find(([k])=>k.toLowerCase()==='auto-submitted')?.[1];
 if(typeof auto==='string'&&auto.trim()&&!/^no$/i.test(auto.trim()))return 'automatic_response';
 return 'linked_inbound';
}
export function monitorDecision(input){
 if(input.link?.conflict)return {state:'held',reason:'Conflicting tracking link'};
 const state=followupState({...input,manualStopped:input.link?.stopped===true});
 if(state.state==='stopped'&&state.reason==='Linked inbound message; review inbox'){
  const types=(input.inbound||[]).map(m=>classifyInbound(input.outbound,m)).filter(Boolean);
  const classification=types.includes('possible_delivery_failure')?'possible_delivery_failure':types.includes('linked_inbound')?'linked_inbound':'automatic_response';
  return {...state,classification};
 }
 if(state.state==='review_only'&&!input.scanComplete)return {state:'held',reason:'Mailbox scan incomplete'};
 return state;
}
