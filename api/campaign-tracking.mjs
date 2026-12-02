import {followupState} from '../src/lib/followupState.mjs';
import {deterministicStopId} from '../src/lib/mailboxMonitor.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const reply=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))};
const noteType='campaign_tracking',source='recruitment_intelligence';
const serviceHeaders={apikey:SERVICE,authorization:'Bearer '+SERVICE,'Content-Type':'application/json'};
async function rest(table,params,headers,options={}){
 const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{...options,headers:{...headers,...(options.headers||{})},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Database request failed');
 return r.json();
}
const messageFields='id,company_id,thread_id,message_id,in_reply_to,references_header,direction,sender,recipients,subject,sent_at,received_at,delivery_status';
function decode(row){try{const data=JSON.parse(row.note);return uuid(data.outbound_id)&&uuid(data.vacancy_id)&&['linked','stopped'].includes(data.event)?{...data,note_id:row.id,created_at:row.created_at}:null}catch{return null}}
export default async function handler(req,res){
 if(req.method!=='POST')return reply(res,405,{error:'Method not allowed'});
 if(!ANON||!SERVICE)return reply(res,503,{error:'Campaign tracking unavailable.'});
 try{
  const token=String(req.headers.authorization||'').match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return reply(res,401,{error:'Sign in required.'});
  const headers={apikey:ANON,authorization:'Bearer '+token};
  const u=await fetch(SUPA+'/auth/v1/user',{headers,signal:AbortSignal.timeout(8000)});
  if(!u.ok)return reply(res,401,{error:'Invalid session.'});
  const user=await u.json();if(!uuid(user.id))return reply(res,401,{error:'Invalid session.'});
  const [profile]=await rest('profiles',{id:'eq.'+user.id,select:'id,company_id,role'},headers);
  if(!profile||!uuid(profile.company_id)||!['owner','manager'].includes(profile.role))return reply(res,403,{error:'Management access required.'});
  let input;try{input=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return reply(res,400,{error:'Invalid JSON.'})}
  if(!uuid(input?.client_id)||!['list','link','check','stop'].includes(input.action))return reply(res,400,{error:'Select a valid client and action.'});
  const tenant={company_id:'eq.'+profile.company_id},clientFilter={...tenant,client_id:'eq.'+input.client_id};
  const [client]=await rest('clients',{...tenant,id:'eq.'+input.client_id,select:'id,company_name,status,call_status'},headers);
  if(!client)return reply(res,404,{error:'Client not found.'});
  const notes=await rest('client_contact_notes',{...clientFilter,note_type:'eq.'+noteType,source:'eq.'+source,select:'id,note,created_at',order:'created_at.desc,id.desc',limit:'1000'},serviceHeaders);
  if(notes.length>=1000)return reply(res,409,{error:'Tracking history requires administrative review.'});
  const events=notes.map(decode).filter(Boolean);
  const save=async data=>{
   const stop=data.event==='stopped';
   const id=stop?deterministicStopId({company_id:profile.company_id,client_id:client.id,outbound_id:data.outbound_id}):undefined;
   return rest('client_contact_notes',stop?{select:'id',on_conflict:'id'}:{select:'id'},serviceHeaders,{method:'POST',headers:{prefer:stop?'resolution=ignore-duplicates,return=representation':'return=representation'},body:JSON.stringify({...(id?{id}:{}),company_id:profile.company_id,client_id:client.id,note:JSON.stringify(data),note_type:noteType,source,created_by:user.id})});
  };
  const threads=await rest('staff_email_threads',{...clientFilter,select:'id',limit:'1000'},headers);
  const threadIds=threads.map(t=>t.id).filter(uuid);
  if(threads.length>=1000)return reply(res,409,{error:'Too many linked threads; review in the inbox.'});
  if(input.action==='list'){
   const messages=threadIds.length?await rest('staff_email_messages',{...tenant,thread_id:'in.('+threadIds.join(',')+')',direction:'eq.outbound',select:'id,subject,sent_at',order:'sent_at.desc',limit:'50'},headers):[];
   const links=events.filter(e=>e.event==='linked').filter((e,i,a)=>a.findIndex(x=>x.outbound_id===e.outbound_id)===i).map(e=>({outbound_id:e.outbound_id,vacancy_id:e.vacancy_id,stopped:events.some(x=>x.event==='stopped'&&x.outbound_id===e.outbound_id),created_at:e.created_at}));
   return reply(res,200,{messages,links});
  }
  if(!uuid(input.outbound_id))return reply(res,400,{error:'Select an outbound message.'});
  const existing=events.find(e=>e.event==='linked'&&e.outbound_id===input.outbound_id);
  if(input.action==='stop'){
   if(!existing)return reply(res,404,{error:'Tracking link not found.'});
   if(!events.some(e=>e.event==='stopped'&&e.outbound_id===input.outbound_id))await save({event:'stopped',outbound_id:existing.outbound_id,vacancy_id:existing.vacancy_id,reason:'Manual stop'});
   return reply(res,200,{state:'stopped',reason:'Manual stop'});
  }
  if(input.action==='link'&&(input.confirmed!==true||!uuid(input.vacancy_id)))return reply(res,400,{error:'Confirm the exact original sent message and vacancy.'});
  const vacancyId=existing?.vacancy_id||input.vacancy_id;
  if(!uuid(vacancyId)||(!existing&&input.action==='check'))return reply(res,404,{error:'Tracking link not found.'});
  if(existing&&input.action==='link'&&existing.vacancy_id!==input.vacancy_id)return reply(res,409,{error:'Message is already linked to a different vacancy.'});
  const [outbound]=await rest('staff_email_messages',{...tenant,id:'eq.'+input.outbound_id,direction:'eq.outbound',select:messageFields},headers);
  if(!outbound||!threadIds.includes(outbound.thread_id)||!outbound.message_id||!Array.isArray(outbound.recipients)||outbound.recipients.length!==1)return reply(res,409,{error:'An original single-recipient outbound message in a linked client thread is required.'});
  const [vacancy]=await rest('client_external_vacancies',{...clientFilter,id:'eq.'+vacancyId,select:'id,client_id,title,source_url,status,last_verified_at,expires_at'},headers);
  if(!vacancy)return reply(res,404,{error:'Vacancy not found.'});
  if(!existing)await save({event:'linked',outbound_id:outbound.id,vacancy_id:vacancy.id});
  const recipients=outbound.recipients.map(x=>String(x).trim().toLowerCase()).filter(Boolean);
  const [inbound,direct,mailboxes,suppression,contacts,clientSuppressions]=await Promise.all([
   rest('staff_email_messages',{...tenant,thread_id:'eq.'+outbound.thread_id,direction:'eq.inbound',select:messageFields,limit:'1000'},headers),
   rest('staff_email_messages',{...tenant,in_reply_to:'eq.'+outbound.message_id,direction:'eq.inbound',select:messageFields,limit:'1000'},headers),
   rest('workspace_mailboxes',{...tenant,select:'is_active,last_synced_at,last_sync_error',limit:'2'},serviceHeaders),
   rest('b2b_call_suppressions',{...tenant,email_normalized:'eq.'+recipients[0],select:'id',limit:'1'},serviceHeaders),
   rest('client_recruitment_contacts',{...clientFilter,communication_opt_out:'eq.true',select:'id',limit:'1'},serviceHeaders),
   rest('b2b_call_suppressions',{...clientFilter,select:'id',limit:'1'},serviceHeaders)
  ]);
  const manualStopped=events.some(e=>e.event==='stopped'&&e.outbound_id===outbound.id);
  let state=followupState({client,vacancy,outbound,inbound:[...inbound,...direct],suppressed:!!(suppression.length||contacts.length||clientSuppressions.length),mailbox:mailboxes.length===1?mailboxes[0]:null,manualStopped});
  if(state.state==='review_only'&&(inbound.length>=1000||direct.length>=1000))state={state:'held',reason:'Mailbox scan incomplete; inspect manually'};
  if(state.state==='stopped'&&!manualStopped)await save({event:'stopped',outbound_id:outbound.id,vacancy_id:vacancy.id,reason:state.reason});
  return reply(res,200,{...state,sent:false});
 }catch{return reply(res,500,{error:'Tracking check failed. No follow-up was scheduled or sent.'})}
}
