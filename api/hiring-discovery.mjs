import {parseDiscovery,normaliseCompany} from '../src/lib/hiringDiscovery.mjs';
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
  const token=String(req.headers.authorization||'').match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return send(res,401,{error:'Sign in required.'});
  const userResponse=await fetch(SUPA+'/auth/v1/user',{headers:{apikey:ANON,authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)});
  if(!userResponse.ok)return send(res,401,{error:'Invalid session.'});
  const user=await userResponse.json();
  if(!uuid(user.id))return send(res,401,{error:'Invalid session.'});
  const [profile]=await rest('profiles',{id:'eq.'+user.id,select:'id,company_id,role'});
  if(!profile||!uuid(profile.company_id)||!['owner','manager'].includes(profile.role))return send(res,403,{error:'Management access required.'});
  let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return send(res,400,{error:'Invalid JSON.'})}
  if(body?.confirmed!==true||!uuid(body?.client_id))return send(res,400,{error:'Review confirmation and existing client required.'});
  const parsed=parseDiscovery(JSON.stringify([body.record]));
  if(parsed.results.length!==1)return send(res,400,{error:'Valid source and evidence required.'});
  const record=parsed.results[0];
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
  return send(res,200,{id:saved.id});
 }catch{return send(res,500,{error:'Could not save reviewed vacancy. No outreach was initiated.'})}
}
