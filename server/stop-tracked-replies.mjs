import {terminalDelivery} from '../src/lib/delivery-status.mjs';
import {readTrackingHistory} from './tracking-after-sync.mjs';
import {trackingEvents,deterministicStopId,classifyInbound} from '../src/lib/mailboxMonitor.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const fields='id,company_id,thread_id,message_id,in_reply_to,references_header,direction,sender,recipients,sent_at,received_at,delivery_status,raw_headers';
export async function stopTrackedReplies(company,rest){
 if(!uuid(company))throw Error('Invalid workspace.');
 const tenant={company_id:'eq.'+company};
 const notes=await readTrackingHistory(rest,tenant);
 const active=trackingEvents(notes).filter(x=>x.company_id===company&&!x.stopped&&!x.conflict);
 if(active.length>100)throw Error('Tracking scan capacity exceeded.');
 let stopped=0;
 for(const link of active){
  const [out]=await rest('staff_email_messages',{...tenant,id:'eq.'+link.outbound_id,direction:'eq.outbound',select:fields,limit:'1'});
  if(!out||out.company_id!==company||!uuid(out.thread_id)||(!out.message_id&&!terminalDelivery(out.delivery_status))||out.recipients?.length!==1)continue;
  const [thread]=await rest('staff_email_threads',{...tenant,id:'eq.'+out.thread_id,client_id:'eq.'+link.client_id,select:'id',limit:'1'});
  const [vacancy]=await rest('client_external_vacancies',{...tenant,id:'eq.'+link.vacancy_id,client_id:'eq.'+link.client_id,select:'id',limit:'1'});
  if(!thread||!vacancy)continue;
  const [same,direct]=await Promise.all([
   rest('staff_email_messages',{...tenant,thread_id:'eq.'+out.thread_id,direction:'eq.inbound',select:fields,limit:'1000'}),
   out.message_id?rest('staff_email_messages',{...tenant,in_reply_to:'eq.'+out.message_id,direction:'eq.inbound',select:fields,limit:'1000'}):Promise.resolve([])
  ]);
  const kinds=[...same,...direct].map(m=>classifyInbound(out,m)).filter(Boolean);
  const terminal=terminalDelivery(out.delivery_status);
  if(!terminal&&!kinds.length)continue;
  const classification=terminal?'terminal_delivery':kinds.includes('possible_delivery_failure')?'possible_delivery_failure':kinds.includes('linked_inbound')?'linked_inbound':'automatic_response';
  const saved=await rest('client_contact_notes',{on_conflict:'id',select:'id'},{method:'POST',headers:{prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify({id:deterministicStopId(link),company_id:company,client_id:link.client_id,note_type:'campaign_tracking',source:'recruitment_intelligence',note:JSON.stringify({event:'stopped',outbound_id:link.outbound_id,vacancy_id:link.vacancy_id,reason:terminal?'Delivery stopped: '+out.delivery_status:'Linked inbound message; review inbox',classification}),created_by:null})});
  stopped+=saved.length;
 }
 return stopped;
}
