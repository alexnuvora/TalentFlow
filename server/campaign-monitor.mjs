import {refreshDelivery,retrieveProviderEmail} from '../src/lib/delivery-status.mjs';
import {timingSafeEqual} from 'node:crypto';
import {inboundReceiptFilter,readTrackingHistory} from './tracking-after-sync.mjs';
import {trackingEvents,deterministicStopId,monitorDecision} from '../src/lib/mailboxMonitor.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
const SECRET=process.env.CRON_SECRET||'';
const COMPANY=process.env.VORLEN_CAMPAIGN_MONITOR_COMPANY_ID||'';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const headers={apikey:SERVICE,authorization:'Bearer '+SERVICE,'Content-Type':'application/json'};
const reply=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))};
function authorized(value){const a=Buffer.from(String(value||'')),b=Buffer.from('Bearer '+SECRET);return SECRET.length>=32&&a.length===b.length&&timingSafeEqual(a,b)}
async function rest(table,params,options={}){
 const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{...options,headers:{...headers,...(options.headers||{})},signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Database request failed');return r.json();
}
const fields='id,company_id,thread_id,provider,provider_email_id,subject,message_id,in_reply_to,references_header,direction,sender,recipients,sent_at,received_at,delivery_status,raw_headers';
const filter=ids=>'in.('+[...new Set(ids)].join(',')+')';
export default async function handler(req,res){
 if(req.method!=='GET')return reply(res,405,{error:'Method not allowed'});
 if(!authorized(req.headers.authorization))return reply(res,401,{error:'Unauthorized'});
 if(process.env.VORLEN_CAMPAIGN_MONITOR_ENABLED!=='true'||!SERVICE||!uuid(COMPANY))return reply(res,503,{error:'Monitor disabled or unconfigured'});
 const tenant={company_id:'eq.'+COMPANY};
 try{
  const notes=await readTrackingHistory(rest,tenant);
  const active=trackingEvents(notes).filter(e=>e.company_id===COMPANY&&!e.stopped);
  if(!active.length)return reply(res,200,{checked:0,stopped:0,held:0,review_only:0,sent:false});
  if(active.length>100)return reply(res,409,{error:'Active tracking capacity reached; no automatic clearance.'});
  const [outbound,clients,vacancies,threads,mailboxes,suppressions,contacts]=await Promise.all([
   rest('staff_email_messages',{...tenant,id:filter(active.map(x=>x.outbound_id)),direction:'eq.outbound',select:fields,limit:'1000'}),
   rest('clients',{...tenant,id:filter(active.map(x=>x.client_id)),select:'id,status,call_status,company_name',limit:'1000'}),
   rest('client_external_vacancies',{...tenant,id:filter(active.map(x=>x.vacancy_id)),select:'id,client_id,title,status,source_url,last_verified_at,expires_at',limit:'1000'}),
   rest('staff_email_threads',{...tenant,client_id:filter(active.map(x=>x.client_id)),select:'id,client_id',limit:'1000'}),
   rest('workspace_mailboxes',{...tenant,select:'is_active,last_synced_at,last_sync_error',limit:'2'}),
   rest('b2b_call_suppressions',{...tenant,select:'client_id,email_normalized',limit:'1000'}),
   rest('client_recruitment_contacts',{...tenant,client_id:filter(active.map(x=>x.client_id)),communication_opt_out:'eq.true',select:'client_id',limit:'1000'})
  ]);
  const times=outbound.map(x=>Date.parse(x.sent_at)).filter(Number.isFinite);
  const incoming=times.length?await rest('staff_email_messages',{...tenant,direction:'eq.inbound',...inboundReceiptFilter(Math.min(...times)),select:fields,limit:'1000'}):[];
  const scanComplete=times.length>0&&incoming.length<1000&&threads.length<1000&&suppressions.length<1000&&contacts.length<1000;
  const counts={checked:0,stopped:0,held:0,review_only:0,awaiting_initial:0};
  const stops=[];
  const providerBudget=AbortSignal.timeout(8000);
  for(const link of active){
   let message=outbound.find(x=>x.id===link.outbound_id);
   const client=clients.find(x=>x.id===link.client_id);
   const vacancy=vacancies.find(x=>x.id===link.vacancy_id&&x.client_id===link.client_id);
   if(!client||!message||!threads.some(t=>t.id===message.thread_id&&t.client_id===link.client_id)||!Array.isArray(message.recipients)||message.recipients.length!==1){counts.checked++;counts.held++;continue}
   const recipient=String(message.recipients[0]||'').trim().toLowerCase();
   const suppressed=suppressions.some(s=>s.client_id===link.client_id||s.email_normalized===recipient)||contacts.some(c=>c.client_id===link.client_id);
   let providerStatusVerified=false;
   try{const fresh=await refreshDelivery(message,{rest,getEmail:id=>retrieveProviderEmail(id,process.env.RESEND_TRACKING_API_KEY||process.env.RESEND_API_KEY,providerBudget)});message=fresh.outbound;providerStatusVerified=fresh.verified}catch{/* Hold on provider error, but still detect known replies or terminal failures. */}
   const state=monitorDecision({link,client,vacancy,outbound:message,inbound:incoming,providerStatusVerified,suppressed,mailbox:mailboxes.length===1?mailboxes[0]:null,scanComplete});
   counts.checked++;counts[state.state]=(counts[state.state]||0)+1;
   if(state.state==='stopped')stops.push({id:deterministicStopId(link),company_id:COMPANY,client_id:link.client_id,note_type:'campaign_tracking',source:'recruitment_intelligence',note:JSON.stringify({event:'stopped',outbound_id:link.outbound_id,vacancy_id:link.vacancy_id,reason:state.reason,classification:state.classification||null}),created_by:null});
  }
  if(stops.length)await rest('client_contact_notes',{on_conflict:'id',select:'id'},{method:'POST',headers:{prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify(stops)});
  return reply(res,200,{...counts,scanComplete,sent:false});
 }catch{return reply(res,500,{error:'Monitoring failed; no clearance or sending performed.'})}
}
