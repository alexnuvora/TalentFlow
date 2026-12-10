import {requireManager} from '../src/lib/intelligenceAuth.mjs';
import {mpcEligibility,mpcMatches,mpcDraft,occupationMatches} from '../src/lib/mpc.mjs';
import {classifyOpportunity} from '../src/lib/recruitmentIntelligence.mjs';
import {requirementContext,validateRequirements,evidenceReview} from '../src/lib/candidateRequirementReview.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const send=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store, private');res.end(JSON.stringify(body))};
const eligibilityFields='id,stage,erased_at,marketing_opt_in_at,marketing_opt_out_at,work_seeker_terms_agreed_at,work_seeker_terms_version,work_seeker_terms_evidence,consent_at,lawful_basis,resume_path,retention_review_at';
const vacancyFields='id,client_id,title,location,source_url,source_type,evidence_excerpt,status,last_verified_at,expires_at';
const clientFields='id,company_name,status,call_status';
async function read(table,params,headers){
 const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{headers,signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Database request failed');return r.json();
}
export default async function handler(req,res){
 if(req.method!=='POST')return send(res,405,{error:'Method not allowed'});
 if(!ANON)return send(res,503,{error:'MPC authentication is not configured.'});
 try{
  const auth=await requireManager(req,{url:SUPA,anon:ANON});
  if(auth.error)return send(res,auth.status,{error:auth.error});
  const {user,profile,headers,token}=auth;
  const gateResponse=await fetch(SUPA+'/rest/v1/rpc/candidate_processing_allowed',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({p_company_id:profile.company_id}),signal:AbortSignal.timeout(8000)});
  if(!gateResponse.ok||await gateResponse.json()!==true)return send(res,409,{error:'Candidate processing is disabled for this workspace.'});
  let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return send(res,400,{error:'Invalid JSON.'})}
  const tenant={company_id:'eq.'+profile.company_id};
  if(body?.action==='list'){
   const rows=await read('candidates',{...tenant,stage:'eq.qualified',erased_at:'is.null',marketing_opt_out_at:'is.null',marketing_opt_in_at:'not.is.null',select:eligibilityFields+',full_name',order:'id',limit:'200'},headers);
   return send(res,200,{candidates:rows.filter(c=>mpcEligibility(c).eligible).map(c=>({id:c.id,name:c.full_name})),truncated:rows.length>=200});
  }
  if(!['match','draft','requirements','requirement-source','compare-evidence'].includes(body?.action)||!uuid(body.candidate_id))return send(res,400,{error:'Select a candidate and action.'});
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
  if(['requirements','requirement-source','compare-evidence'].includes(body.action)){
   if(!client||!vacancy||vacancy.source_type==='internal_test'||classifyOpportunity(client,[vacancy]).stage!=='verified'||!occupationMatches(candidate,vacancy.title).length)return send(res,409,{error:'Current relevant external vacancy required.'});
   let context;try{context=requirementContext(vacancy)}catch(e){return send(res,409,{error:e.message})}
   if(body.action==='requirement-source')return send(res,200,{requirements:[],excerpt:context.excerpt,source_version:vacancy.last_verified_at,review_required:true,candidate_data_sent:false});
   if(body.action==='requirements'){
    if(body.public_evidence_confirmed!==true)return send(res,400,{error:'Confirm the excerpt contains only public job-related information and permitted provider use.'});
    const r=await fetch(SUPA+'/functions/v1/recruitment-intelligence-ai',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action:'intelligence_requirements',client_id:client.id,vacancy_id:vacancy.id,public_evidence_confirmed:true}),signal:AbortSignal.timeout(32000),redirect:'error'});
    if(!r.ok)return send(res,[401,403,409,422,429,503].includes(r.status)?r.status:502,{error:'AI requirement extraction unavailable. Manual review remains available.'});
    const raw=await r.json();let requirements;try{if(raw.candidate_data_sent!==false||raw.review_required!==true||raw.source_version!==vacancy.last_verified_at)throw Error();requirements=validateRequirements(raw,context)}catch{return send(res,422,{error:'Requirement evidence changed or could not be validated.'})}
    return send(res,200,{requirements,excerpt:context.excerpt,source_version:vacancy.last_verified_at,review_required:true,candidate_data_sent:false});
   }
   if(body.source_version!==vacancy.last_verified_at||body.requirements_confirmed!==true)return send(res,409,{error:'Review current vacancy requirements before comparison.'});
   let requirements;try{requirements=validateRequirements(body,context)}catch{return send(res,400,{error:'Requirements must be exact supported phrases from the current excerpt.'})}
   return send(res,200,{review:evidenceReview(candidate,requirements),source_version:vacancy.last_verified_at,review_required:true,candidate_data_sent:false,decision_made:false});
  }
  let draft;try{draft=mpcDraft(candidate,client,vacancy,body.checks)}catch(e){return send(res,409,{error:e.message})}
  return send(res,200,{draft,sent:false,review_required:true});
 }catch{return send(res,500,{error:'Candidate research failed. No information was sent to employers.'})}
}
