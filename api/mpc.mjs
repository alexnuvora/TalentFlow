import {mpcEligibility,mpcMatches,mpcDraft} from '../src/lib/mpc.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const send=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store, private');res.end(JSON.stringify(body))};
const eligibilityFields='id,stage,erased_at,marketing_opt_in_at,marketing_opt_out_at,work_seeker_terms_agreed_at,work_seeker_terms_version,work_seeker_terms_evidence,consent_at,lawful_basis,resume_path,retention_review_at';
const vacancyFields='id,client_id,title,location,source_url,status,last_verified_at,expires_at';
const clientFields='id,company_name,status,call_status';
async function read(table,params,headers){
 const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{headers,signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Database request failed');return r.json();
}
export default async function handler(req,res){
 if(req.method!=='POST')return send(res,405,{error:'Method not allowed'});
 if(!ANON)return send(res,503,{error:'MPC authentication is not configured.'});
 try{
  const token=String(req.headers.authorization||'').match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return send(res,401,{error:'Sign in required.'});
  const headers={apikey:ANON,authorization:'Bearer '+token};
  const u=await fetch(SUPA+'/auth/v1/user',{headers,signal:AbortSignal.timeout(8000)});
  if(!u.ok)return send(res,401,{error:'Invalid session.'});
  const user=await u.json();if(!uuid(user.id))return send(res,401,{error:'Invalid session.'});
  const [profile]=await read('profiles',{id:'eq.'+user.id,select:'id,role,company_id'},headers);
  if(!profile||!uuid(profile.company_id)||!['owner','manager'].includes(profile.role))return send(res,403,{error:'Management access required.'});
  const gateResponse=await fetch(SUPA+'/rest/v1/rpc/candidate_processing_allowed',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({p_company_id:profile.company_id}),signal:AbortSignal.timeout(8000)});
  if(!gateResponse.ok||await gateResponse.json()!==true)return send(res,409,{error:'Candidate processing is disabled for this workspace.'});
  let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return send(res,400,{error:'Invalid JSON.'})}
  const tenant={company_id:'eq.'+profile.company_id};
  if(body?.action==='list'){
   const rows=await read('candidates',{...tenant,stage:'eq.qualified',erased_at:'is.null',marketing_opt_out_at:'is.null',marketing_opt_in_at:'not.is.null',select:eligibilityFields+',full_name',order:'id',limit:'200'},headers);
   return send(res,200,{candidates:rows.filter(c=>mpcEligibility(c).eligible).map(c=>({id:c.id,name:c.full_name})),truncated:rows.length>=200});
  }
  if(!['match','draft'].includes(body?.action)||!uuid(body.candidate_id))return send(res,400,{error:'Select a candidate and action.'});
  const [candidate]=await read('candidates',{...tenant,id:'eq.'+body.candidate_id,select:eligibilityFields+',experience_summary,training_qualifications,authorisations'},headers);
  if(!candidate)return send(res,404,{error:'Candidate not found.'});
  const gate=mpcEligibility(candidate);if(!gate.eligible)return send(res,409,{error:gate.reasons.join('; ')});
  if(body.action==='match'){
   const [clients,vacancies]=await Promise.all([
    read('clients',{...tenant,select:clientFields,order:'id',limit:'1000'},headers),
    read('client_external_vacancies',{...tenant,status:'eq.verified',expires_at:'gt.'+new Date().toISOString(),select:vacancyFields,order:'id',limit:'1000'},headers)
   ]);
   return send(res,200,{matches:mpcMatches(candidate,clients,vacancies),truncated:clients.length>=1000||vacancies.length>=1000});
  }
  if(!uuid(body.client_id)||!uuid(body.vacancy_id))return send(res,400,{error:'Select an employer and vacancy.'});
  const [[client],[vacancy]]=await Promise.all([
   read('clients',{...tenant,id:'eq.'+body.client_id,select:clientFields},headers),
   read('client_external_vacancies',{...tenant,id:'eq.'+body.vacancy_id,client_id:'eq.'+body.client_id,select:vacancyFields},headers)
  ]);
  let draft;try{draft=mpcDraft(candidate,client,vacancy,body.checks)}catch(e){return send(res,409,{error:e.message})}
  return send(res,200,{draft,sent:false,review_required:true});
 }catch{return send(res,500,{error:'Candidate research failed. No information was sent to employers.'})}
}
