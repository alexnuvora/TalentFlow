import {requireManager} from '../src/lib/intelligenceAuth.mjs';
import {outreachContext,validateOutreach} from '../src/lib/outreachDraft.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const recent=new Map();
const reply=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))};
async function read(table,params,headers){
 const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{headers,signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Database access failed');
 return r.json();
}
export default async function handler(req,res){
 if(req.method!=='POST')return reply(res,405,{error:'Method not allowed'});
 if(!ANON)return reply(res,503,{error:'Authentication or governance configuration is unavailable.'});
 try{
  const auth=await requireManager(req,{url:SUPA,anon:ANON});
  if(auth.error)return reply(res,auth.status,{error:auth.error});
  const {user,profile,headers,token}=auth;
  let input;try{input=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return reply(res,400,{error:'Invalid JSON.'})}
  if(input?.action==='status'){
   const r=await fetch(SUPA+'/functions/v1/recruitment-intelligence-ai',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action:'intelligence_outreach_status'}),redirect:'error',signal:AbortSignal.timeout(10000)});
   if(!r.ok)return reply(res,r.status===401||r.status===403?r.status:503,{error:'Agnes readiness check unavailable. Verify the deployed AI function.'});
   const raw=await r.json();
   if(raw.provider!=='agnes'||typeof raw.configured!=='boolean'||typeof raw.feature_approved!=='boolean'||typeof raw.governance_approved!=='boolean'||raw.live_request_tested!==false)return reply(res,503,{error:'Agnes readiness response unavailable.'});
   return reply(res,200,{provider:'agnes',configured:raw.configured,feature_approved:raw.feature_approved,governance_approved:raw.governance_approved,ready:raw.configured&&raw.feature_approved&&raw.governance_approved,live_request_tested:false});
  }
  if(!uuid(input?.client_id)||!uuid(input?.vacancy_id))return reply(res,400,{error:'Select a client and vacancy.'});
  const [clients,vacancies]=await Promise.all([
   read('clients',{id:'eq.'+input.client_id,company_id:'eq.'+profile.company_id,select:'id,company_name,status,call_status'},headers),
   read('client_external_vacancies',{id:'eq.'+input.vacancy_id,company_id:'eq.'+profile.company_id,client_id:'eq.'+input.client_id,select:'id,client_id,title,location,source_url,status,last_verified_at,expires_at'},headers)
  ]);
  if(!clients[0]||!vacancies[0])return reply(res,404,{error:'Client or vacancy not found.'});
  let context;try{context=outreachContext(clients[0],vacancies[0],input.tone)}catch(e){return reply(res,409,{error:e.message})}
  const now=Date.now();for(const [id,t] of recent)if(now-t>60000)recent.delete(id);
  if(recent.has(user.id)&&now-recent.get(user.id)<10000||recent.size>=1000)return reply(res,429,{error:'Draft generation is temporarily throttled.'});
  recent.set(user.id,now);
  const r=await fetch(SUPA+'/functions/v1/recruitment-intelligence-ai',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action:'intelligence_outreach',client_id:input.client_id,vacancy_id:input.vacancy_id,tone:input.tone}),redirect:'error',signal:AbortSignal.timeout(32000)});
  if(!r.ok)return reply(res,[401,403,404,409,422,429,503].includes(r.status)?r.status:502,{error:'Agnes AI drafting unavailable. Check provider configuration and workspace approval, or use the factual template.'});
  const raw=await r.json();let draft;try{if(raw.provider!=='agnes'||raw.sent!==false)throw Error('Unexpected provider');draft=validateOutreach(raw,context)}catch{return reply(res,422,{error:'Draft did not pass validation. Use the factual template or regenerate.'})}
  return reply(res,200,{draft,provider:'agnes',review_required:true,sent:false});
 }catch{return reply(res,500,{error:'Draft generation failed. No outreach was sent.'})}
}
