import {reviewContact,contactResearchNote} from '../src/lib/contactResearch.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
const reply=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))};
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
async function rest(table,params,options={}){
 const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{...options,headers:{apikey:SERVICE,authorization:'Bearer '+SERVICE,'content-type':'application/json',...(options.headers||{})},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Database request failed');
 return r.json();
}
export default async function handler(req,res){
 if(req.method!=='POST')return reply(res,405,{error:'Method not allowed'});
 if(!ANON||!SERVICE)return reply(res,503,{error:'Contact research is not configured.'});
 try{
  const token=String(req.headers.authorization||'').match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return reply(res,401,{error:'Sign in required.'});
  const u=await fetch(SUPA+'/auth/v1/user',{headers:{apikey:ANON,authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)});
  if(!u.ok)return reply(res,401,{error:'Invalid session.'});
  const user=await u.json();
  if(!uuid(user.id))return reply(res,401,{error:'Invalid session.'});
  const [profile]=await rest('profiles',{id:'eq.'+user.id,select:'id,company_id,role'});
  if(!profile||!uuid(profile.company_id)||!['owner','manager'].includes(profile.role))return reply(res,403,{error:'Management access required.'});
  let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return reply(res,400,{error:'Invalid JSON.'})}
  if(!uuid(body?.client_id))return reply(res,400,{error:'Select a client.'});
  const [client]=await rest('clients',{id:'eq.'+body.client_id,company_id:'eq.'+profile.company_id,select:'id,company_name,website,status,call_status'});
  if(!client)return reply(res,404,{error:'Client not found.'});
  if(['closed','paused'].includes(client.status)||['do_not_contact','do_not_call','not_interested','wrong_number'].includes(client.call_status))return reply(res,409,{error:'Excluded client.'});
  let record;try{record=reviewContact(body.record,client.website)}catch(e){return reply(res,400,{error:e.message})}
  const note=contactResearchNote(record);
  const [saved]=await rest('client_contact_notes',{select:'id'},{method:'POST',headers:{prefer:'return=representation'},body:JSON.stringify({company_id:profile.company_id,client_id:client.id,note,note_type:'contact_research',source:'manual_web_review',created_by:user.id})});
  return reply(res,200,{id:saved.id});
 }catch{return reply(res,500,{error:'Could not save contact research. No outreach was initiated.'})}
}
