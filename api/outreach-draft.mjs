import {outreachContext,outreachPrompt,validateOutreach} from '../src/lib/outreachDraft.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
const KEY=process.env.AI_API_KEY||process.env.OPENAI_API_KEY||'';
const MODEL=process.env.AI_MODEL||process.env.OPENAI_MODEL||'';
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
 if(!ANON||!SERVICE)return reply(res,503,{error:'Authentication or governance configuration is unavailable.'});
 try{
  const token=String(req.headers.authorization||'').match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return reply(res,401,{error:'Sign in required.'});
  const headers={apikey:ANON,authorization:'Bearer '+token};
  const u=await fetch(SUPA+'/auth/v1/user',{headers,signal:AbortSignal.timeout(8000)});
  if(!u.ok)return reply(res,401,{error:'Invalid session.'});
  const user=await u.json();
  if(!uuid(user.id))return reply(res,401,{error:'Invalid session.'});
  const [profile]=await read('profiles',{id:'eq.'+user.id,select:'id,company_id,role'},headers);
  if(!profile||!uuid(profile.company_id)||!['owner','manager'].includes(profile.role))return reply(res,403,{error:'Management access required.'});
  let input;try{input=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return reply(res,400,{error:'Invalid JSON.'})}
  if(!uuid(input?.client_id)||!uuid(input?.vacancy_id))return reply(res,400,{error:'Select a client and vacancy.'});
  const [clients,vacancies]=await Promise.all([
   read('clients',{id:'eq.'+input.client_id,company_id:'eq.'+profile.company_id,select:'id,company_name,status,call_status'},headers),
   read('client_external_vacancies',{id:'eq.'+input.vacancy_id,company_id:'eq.'+profile.company_id,client_id:'eq.'+input.client_id,select:'id,client_id,title,location,source_url,status,last_verified_at,expires_at'},headers)
  ]);
  if(!clients[0]||!vacancies[0])return reply(res,404,{error:'Client or vacancy not found.'});
  let context;try{context=outreachContext(clients[0],vacancies[0],input.tone)}catch(e){return reply(res,409,{error:e.message})}
  if(!KEY||!MODEL||process.env.VORLEN_AI_OUTREACH_APPROVED!=='true')return reply(res,503,{error:'AI outreach drafting is disabled until provider approval and credentials are configured. Use the existing factual template.'});
  const g=await fetch(SUPA+'/rest/v1/rpc/ai_governance_ready',{method:'POST',headers:{apikey:SERVICE,authorization:'Bearer '+SERVICE,'Content-Type':'application/json'},body:JSON.stringify({p_company:profile.company_id}),signal:AbortSignal.timeout(8000)});
  if(!g.ok||await g.json()!==true)return reply(res,409,{error:'Workspace AI governance approval is required.'});
  const now=Date.now();for(const [id,t] of recent)if(now-t>60000)recent.delete(id);
  if(recent.has(user.id)&&now-recent.get(user.id)<10000||recent.size>=1000)return reply(res,429,{error:'Draft generation is temporarily throttled.'});
  recent.set(user.id,now);
  const prompt=outreachPrompt(context);
  const r=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+KEY,'Content-Type':'application/json'},body:JSON.stringify({model:MODEL,temperature:0.2,max_tokens:350,response_format:{type:'json_object'},messages:[{role:'system',content:prompt.system},{role:'user',content:prompt.user}]}),signal:AbortSignal.timeout(20000)});
  if(!r.ok)return reply(res,502,{error:'AI provider unavailable. Use the factual template.'});
  const raw=await r.json();let draft;try{draft=validateOutreach(JSON.parse(raw?.choices?.[0]?.message?.content||''),context)}catch{return reply(res,422,{error:'Draft did not pass validation. Use the factual template or regenerate.'})}
  return reply(res,200,{draft,review_required:true,sent:false});
 }catch{return reply(res,500,{error:'Draft generation failed. No outreach was sent.'})}
}
