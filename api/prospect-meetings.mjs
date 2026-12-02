import {randomUUID} from 'node:crypto';
import {validateOutcome,latestOutcomes,meetingConflict,calendarFile,conversionMetrics} from '../src/lib/prospectMeetings.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const service={apikey:SERVICE,authorization:'Bearer '+SERVICE,'Content-Type':'application/json'};
const reply=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))};
async function rest(table,params,headers=service,options={}){
 const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{...options,headers:{...headers,...(options.headers||{})},signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Database request failed');return r.json();
}
export default async function handler(req,res){
 if(req.method!=='POST')return reply(res,405,{error:'Method not allowed'});
 if(!ANON||!SERVICE)return reply(res,503,{error:'Prospect outcomes unavailable.'});
 try{
  const token=String(req.headers.authorization||'').match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return reply(res,401,{error:'Sign in required.'});
  const headers={apikey:ANON,authorization:'Bearer '+token};
  const u=await fetch(SUPA+'/auth/v1/user',{headers,signal:AbortSignal.timeout(8000)});
  if(!u.ok)return reply(res,401,{error:'Invalid session.'});
  const user=await u.json();if(!uuid(user.id))return reply(res,401,{error:'Invalid session.'});
  const [profile]=await rest('profiles',{id:'eq.'+user.id,select:'id,company_id,role'},headers);
  if(!profile||!uuid(profile.company_id)||!['owner','manager'].includes(profile.role))return reply(res,403,{error:'Management access required.'});
  let b;try{b=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return reply(res,400,{error:'Invalid JSON.'})}
  if(!['summary','history','record','calendar'].includes(b?.action))return reply(res,400,{error:'Invalid action.'});
  const tenant={company_id:'eq.'+profile.company_id};
  const getNotes=(type,params={})=>rest('client_contact_notes',{...tenant,note_type:'eq.'+type,source:'eq.recruitment_intelligence',select:'id,client_id,note,created_at',order:'created_at.desc,id.desc',limit:'1000',...params});
  if(b.action==='summary'){
   const [executions,outcomes,clients]=await Promise.all([getNotes('campaign_execution'),getNotes('prospect_outcome'),rest('clients',{...tenant,select:'id,terms_accepted_at',limit:'1000'},headers)]);
   if([executions,outcomes,clients].some(r=>r.length>=1000))return reply(res,409,{error:'Report capacity reached. Pagination required before reporting.'});
   return reply(res,200,{metrics:conversionMetrics(executions,outcomes,clients),scope:'all-time unique clients, not attributed conversion'});
  }
  if(!uuid(b.client_id))return reply(res,400,{error:'Select a client.'});
  const [client]=await rest('clients',{...tenant,id:'eq.'+b.client_id,select:'id,company_name,status,call_status'},headers);
  if(!client)return reply(res,404,{error:'Client not found.'});
  const rows=await getNotes('prospect_outcome',{client_id:'eq.'+client.id});
  if(rows.length>=1000)return reply(res,409,{error:'Client outcome history capacity reached.'});
  const latest=latestOutcomes(rows).get(client.id);
  const meeting=latestOutcomes(rows,true).get(client.id);
  if(b.action==='history')return reply(res,200,{latest:latest||null,meeting:meeting||null,history:rows.flatMap(r=>{try{return [{id:r.id,...JSON.parse(r.note)}]}catch{return []}}).slice(0,50)});
  if(b.action==='calendar'){
   if(!meeting||meeting.kind!=='meeting_confirmed')return reply(res,409,{error:'No current confirmed meeting.'});
   return reply(res,200,{calendar:calendarFile(client,meeting),filename:'vorlen-recruitment-meeting.ics'});
  }
  let outcome;try{outcome=validateOutcome(b,client)}catch(e){return reply(res,400,{error:e.message})}
  if(['meeting_cancelled','meeting_completed'].includes(outcome.kind)){
   if(!meeting||!['meeting_proposed','meeting_confirmed'].includes(meeting.kind)||outcome.kind==='meeting_completed'&&(meeting.kind!=='meeting_confirmed'||Date.parse(meeting.end)>Date.now()))return reply(res,409,{error:'A relevant prior meeting is required; completed meetings must have ended.'});
   outcome={...outcome,start:meeting.start,end:meeting.end,mode:meeting.mode,previous_id:meeting.id};
  }
  if(['meeting_proposed','meeting_confirmed'].includes(outcome.kind)&&meeting?.kind==='meeting_confirmed'&&Date.parse(meeting.end)>Date.now())return reply(res,409,{error:'Cancel the current confirmed meeting before recording a new one.'});
  if(outcome.kind==='meeting_confirmed'){
   const all=await getNotes('prospect_outcome');
   if(all.length>=1000)return reply(res,409,{error:'Meeting calendar capacity reached.'});
   if(meetingConflict(outcome,latestOutcomes(all,true),client.id))return reply(res,409,{error:'Overlaps another recorded confirmed employer meeting. Check your calendar.'});
  }
  const id=randomUUID();
  await rest('client_contact_notes',{select:'id'},service,{method:'POST',headers:{prefer:'return=representation'},body:JSON.stringify({id,company_id:profile.company_id,client_id:client.id,note_type:'prospect_outcome',source:'recruitment_intelligence',note:JSON.stringify(outcome),created_by:user.id})});
  return reply(res,200,{recorded:true,outcome:{...outcome,id},invitation_sent:false});
 }catch{return reply(res,500,{error:'Prospect workflow failed. No invitation was sent.'})}
}
