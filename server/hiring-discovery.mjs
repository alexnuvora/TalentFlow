import {requireManager} from '../src/lib/intelligenceAuth.mjs';
import {parseDiscovery,normaliseCompany} from '../src/lib/hiringDiscovery.mjs';
import {isDiscoveryId,freshObservation,matchesQueueRecord} from '../src/lib/discoveryInbox.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
const send=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))};
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
async function rest(table,params,options={}){
 const response=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{...options,headers:{apikey:SERVICE,authorization:'Bearer '+SERVICE,'content-type':'application/json',...(options.headers||{})},signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error('Database operation failed');
 return response.json();
}
export default async function handler(req,res){
 if(req.method!=='POST')return send(res,405,{error:'Method not allowed'});
 if(!ANON||!SERVICE)return send(res,503,{error:'Discovery persistence is not configured.'});
 try{
  const auth=await requireManager(req,{url:SUPA,anon:ANON});
  if(auth.error)return send(res,auth.status,{error:auth.error});
  const {user,profile,headers,token}=auth;
  let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return send(res,400,{error:'Invalid JSON.'})}
  if(body?.confirmed!==true||!uuid(body?.client_id))return send(res,400,{error:'Review confirmation and existing client required.'});
  const parsed=parseDiscovery(JSON.stringify([body.record]));
  if(parsed.results.length!==1)return send(res,400,{error:'Valid source and evidence required.'});
  const record=parsed.results[0];
  let queued=null;
  if(body.queue_id!==undefined){
   if(!isDiscoveryId(body.queue_id)||!Number.isFinite(Date.parse(body.last_seen_at)))return send(res,400,{error:'Invalid review queue selection.'});
   const rows=await rest('hiring_discovery_inbox',{company_id:'eq.'+profile.company_id,id:'eq.'+body.queue_id,status:'eq.pending',select:'id,employer_name,title,location,source_url,evidence_excerpt,last_seen_at',limit:'2'});
   queued=rows.length===1?rows[0]:null;
   if(!queued||Date.parse(queued.last_seen_at)!==Date.parse(body.last_seen_at)||!freshObservation(queued.last_seen_at)||!matchesQueueRecord(record,queued))return send(res,409,{error:'Discovery item changed or expired. Refresh and re-check the source.'});
  }
  const [client]=await rest('clients',{id:'eq.'+body.client_id,company_id:'eq.'+profile.company_id,select:'id,company_name,status,call_status'});
  if(!client)return send(res,404,{error:'Client not found.'});
  if(normaliseCompany(client.company_name)!==normaliseCompany(record.company_name))return send(res,409,{error:'Company name must match the selected client.'});
  if(['closed','paused'].includes(client.status)||['do_not_contact','do_not_call','not_interested','wrong_number'].includes(client.call_status))return send(res,409,{error:'Excluded client.'});
  const now=new Date();
  const payload={company_id:profile.company_id,client_id:client.id,title:record.title,location:record.location||null,source_url:record.source_url,source_domain:new URL(record.source_url).hostname,source_type:'web',evidence_excerpt:record.evidence_excerpt,last_verified_at:now.toISOString(),expires_at:new Date(now.getTime()+48*3600000).toISOString(),status:'verified',discovered_by:'manual_review:'+user.id};
  const [inserted]=await rest('client_external_vacancies',{on_conflict:'company_id,client_id,source_url,title',select:'id'},{method:'POST',headers:{prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify(payload)});
  // A removed vacancy must never be restored by a fresh import or concurrent recheck.
  const [saved]=inserted?[inserted]:await rest('client_external_vacancies',{company_id:'eq.'+profile.company_id,client_id:'eq.'+client.id,source_url:'eq.'+record.source_url,title:'eq.'+record.title,status:'in.(verified,stale)',select:'id'},{method:'PATCH',headers:{prefer:'return=representation'},body:JSON.stringify(payload)});
  if(!saved)return send(res,409,{error:'Vacancy is removed or no longer available for revalidation.'});
  if(queued){
   // Vacancy save is idempotent. If acknowledgement fails, show the real save outcome and leave the queue pending.
   let acknowledged=false;
   try{acknowledged=await rest('rpc/ack_hiring_discovery',{}, {method:'POST',body:JSON.stringify({p_company:profile.company_id,p_id:queued.id,p_seen:queued.last_seen_at,p_user:user.id,p_vacancy:saved.id})})===true}catch{}
   return send(res,200,{id:saved.id,queue_acknowledged:acknowledged,...(!acknowledged?{queue_warning:'Vacancy saved, but queue acknowledgement needs review. Refresh before retrying.'}:{})});
  }
  return send(res,200,{id:saved.id});
 }catch{return send(res,500,{error:'Could not save reviewed vacancy. No outreach was initiated.'})}
}
