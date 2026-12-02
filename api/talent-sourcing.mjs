import {sourcingState,sourcingPack,sourceReadiness} from '../src/lib/talentSourcing.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const reply=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))};
const fields='id,title,location,status,partner_sourcing_state,application_mode';
async function read(table,params,headers){const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{headers,signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('Database access failed');return r.json()}
export default async function handler(req,res){
 if(req.method!=='POST')return reply(res,405,{error:'Method not allowed'});
 if(!ANON)return reply(res,503,{error:'Authentication is not configured.'});
 try{
  const token=String(req.headers.authorization||'').match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return reply(res,401,{error:'Sign in required.'});
  const headers={apikey:ANON,authorization:'Bearer '+token};
  const u=await fetch(SUPA+'/auth/v1/user',{headers,signal:AbortSignal.timeout(8000)});
  if(!u.ok)return reply(res,401,{error:'Invalid session.'});
  const user=await u.json();if(!uuid(user.id))return reply(res,401,{error:'Invalid session.'});
  const [profile]=await read('profiles',{id:'eq.'+user.id,select:'id,role,company_id'},headers);
  if(!profile||!uuid(profile.company_id)||!['owner','manager'].includes(profile.role))return reply(res,403,{error:'Management access required.'});
  const gate=await fetch(SUPA+'/rest/v1/rpc/candidate_processing_allowed',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({p_company_id:profile.company_id}),signal:AbortSignal.timeout(8000)});
  if(!gate.ok||await gate.json()!==true)return reply(res,409,{error:'Candidate processing is currently disabled for this workspace.'});
  let input;try{input=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return reply(res,400,{error:'Invalid JSON.'})}
  const tenant={company_id:'eq.'+profile.company_id};
  if(input?.action==='list'){
   const [jobs,providers]=await Promise.all([
    read('jobs',{...tenant,select:fields,order:'id',limit:'500'},headers),
    read('recruitment_integrations',{...tenant,category:'eq.candidate_source',select:'provider,display_name,category,status',order:'provider',limit:'100'},headers)
   ]);
   return reply(res,200,{jobs:jobs.filter(j=>sourcingState(j)!=='blocked').map(j=>({...j,sourcing_state:sourcingState(j)})),providers:sourceReadiness(providers),truncated:jobs.length>=500||providers.length>=100});
  }
  if(input?.action!=='pack'||!uuid(input.job_id))return reply(res,400,{error:'Select an authorised vacancy.'});
  const [job]=await read('jobs',{...tenant,id:'eq.'+input.job_id,select:fields},headers);
  if(!job)return reply(res,404,{error:'Vacancy not found.'});
  let pack;try{pack=sourcingPack(job,input.channel)}catch(e){return reply(res,409,{error:e.message})}
  return reply(res,200,{pack,published:false,imported:false});
 }catch{return reply(res,500,{error:'Talent sourcing request failed. No personal data was collected.'})}
}
