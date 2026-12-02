import {randomUUID} from 'node:crypto';
import {campaignPlan,planNote} from '../src/lib/campaignPlan.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const reply=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))};
async function rest(table,params,headers,options={}){
 const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{...options,headers:{...headers,...(options.headers||{})},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Database request failed');
 return r.json();
}
export default async function handler(req,res){
 if(req.method!=='POST')return reply(res,405,{error:'Method not allowed'});
 if(!ANON||!SERVICE)return reply(res,503,{error:'Campaign planning is not configured.'});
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
  if(input?.confirmed!==true||!Array.isArray(input.targets)||input.targets.length<1||input.targets.length>25||input.targets.some(x=>!uuid(x?.client_id)||!uuid(x?.vacancy_id)))return reply(res,400,{error:'Review the draft and select 1–25 valid targets.'});
  const filter=ids=>'in.('+ids.join(',')+')';
  const [clients,vacancies]=await Promise.all([
   rest('clients',{company_id:'eq.'+profile.company_id,id:filter(input.targets.map(t=>t.client_id)),select:'id,company_name,status,call_status'},headers),
   rest('client_external_vacancies',{company_id:'eq.'+profile.company_id,id:filter(input.targets.map(t=>t.vacancy_id)),select:'id,client_id,title,location,source_url,status,last_verified_at,expires_at'},headers)
  ]);
  let plan;try{plan=campaignPlan(input.name,input.start,input.targets.map(t=>({client:clients.find(c=>c.id===t.client_id),vacancy:vacancies.find(v=>v.id===t.vacancy_id)})))}catch(e){return reply(res,409,{error:e.message})}
  const planId=randomUUID();
  const notes=plan.entries.map(entry=>({company_id:profile.company_id,client_id:entry.client_id,note:planNote(plan,entry,planId),note_type:'campaign_plan',source:'manual_campaign_planning',created_by:user.id}));
  await rest('client_contact_notes',{select:'id'},{apikey:SERVICE,authorization:'Bearer '+SERVICE,'Content-Type':'application/json'},{method:'POST',headers:{prefer:'return=representation'},body:JSON.stringify(notes)});
  return reply(res,200,{plan_id:planId,companies:notes.length,status:'draft_only',sent:false});
 }catch{return reply(res,500,{error:'Could not save campaign notes. No outreach was initiated.'})}
}
