import process from 'node:process';
import {reconcileCampaignDelivery} from './reconcile-delivery.mjs';
import {requireManager} from './lib/intelligenceAuth.mjs';
import {executionKey,eventId,slotId,executionStatus,prepareExecution,dispatchWindow,followupReviewDates,sameApproval,DAILY_LIMIT} from './lib/campaignExecution.mjs';
import {londonDate} from './lib/campaignPlan.mjs';
const SUPA=process.env.SUPABASE_URL||'';
const ANON=process.env.SUPABASE_ANON_KEY||'';
const SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const service={apikey:SERVICE,authorization:'Bearer '+SERVICE,'Content-Type':'application/json'};
const reply=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))};
async function rest(table,params,headers=service,options={}){
 const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{...options,headers:{...headers,...(options.headers||{})},signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Database request failed');return r.json();
}
const clientFields='id,company_name,status,call_status,email,phone,pecr_subscriber_type,email_marketing_basis,email_marketing_assessed_at,email_marketing_evidence';
const vacancyFields='id,client_id,title,location,source_url,source_type,status,last_verified_at,expires_at';
export default async function handler(req,res){
 if(req.method!=='POST')return reply(res,405,{error:'Method not allowed'});
 if(!ANON||!SERVICE)return reply(res,503,{error:'Execution queue not configured.'});
 try{
  const auth=await requireManager(req,{url:SUPA,anon:ANON});
  if(auth.error)return reply(res,auth.status,{error:auth.error});
  const {user,profile,headers,token}=auth;
  let b;try{b=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return reply(res,400,{error:'Invalid JSON.'})}
  if(!uuid(b?.client_id)||!uuid(b?.vacancy_id)||!['preview','approve','stop','dispatch'].includes(b.action))return reply(res,400,{error:'Select a client, vacancy and action.'});
  const tenant={company_id:'eq.'+profile.company_id},cf={...tenant,client_id:'eq.'+b.client_id};
  const key=executionKey(profile.company_id,b.client_id,b.vacancy_id);
  const readEvents=async()=>{
   const ids=['approved','claimed','sent','stopped'].map(e=>eventId(key,e));
   const rows=await rest('client_contact_notes',{...cf,id:'in.('+ids.join(',')+')',note_type:'eq.campaign_execution',select:'note'});
   return rows.map(r=>JSON.parse(r.note));
  };
  const insert=async(id,note,type='campaign_execution')=>{
   const rows=await rest('client_contact_notes',{on_conflict:'id',select:'id'},service,{method:'POST',headers:{prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify({id,company_id:profile.company_id,client_id:b.client_id,note_type:type,source:'recruitment_intelligence',note:JSON.stringify(note),created_by:user.id})});
   return rows.length===1;
  };
  const load=async()=>{
   const [[client],[vacancy]]=await Promise.all([rest('clients',{...tenant,id:'eq.'+b.client_id,select:clientFields},headers),rest('client_external_vacancies',{...cf,id:'eq.'+b.vacancy_id,select:vacancyFields},headers)]);
   if(!client||!vacancy)throw Error('Client or vacancy unavailable.');
   return {client,vacancy};
  };
  const {client,vacancy}=await load();
  let events=await readEvents(),state=executionStatus(events);
  if(b.action==='stop'){
   await insert(eventId(key,'stopped'),{event:'stopped',at:new Date().toISOString()});
   return reply(res,200,{state:'stopped'});
  }
  const reconcile=async(sent,approved)=>{
   try{
    const tracking=await reconcileCampaignDelivery({company:profile.company_id,client:b.client_id,vacancy:b.vacancy_id,providerId:sent.provider_id,approval:approved,rest:(table,params,options)=>rest(table,params,service,options),getEmail:async id=>{
     const key=process.env.RESEND_TRACKING_API_KEY||process.env.RESEND_API_KEY;
     if(!key)throw Error('Tracking retrieval not configured.');
     const r=await fetch('https://api.resend.com/emails/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(5000)});
     if(!r.ok)throw Error('Tracking retrieval unavailable.');return r.json();
    }});
    return {state:tracking.stopped?'stopped':'sent',tracking_status:tracking.stopped?'stopped':'linked',provider_accepted:true,followup_dates:[]};
   }catch{return {state:'sent',tracking_status:'pending',provider_accepted:true,followup_dates:[],tracking_warning:'Email accepted. Tracking requires reconciliation; refresh to retry tracking only. Do not resend.'};}
  };
  if(state==='sent')return reply(res,200,await reconcile(events.find(e=>e.event==='sent'),events.find(e=>e.event==='approved')));
  if(['stopped','reconciliation_required'].includes(state))return reply(res,200,{state,followup_dates:[]});
  const compliance=async(c,v)=>{
   const draft=prepareExecution(c,v);
   const phone=String(c.phone||'').replace(/[^0-9]/g,'');
   const checks=[
    rest('b2b_call_suppressions',{...cf,select:'id',limit:'1'}),
    rest('b2b_call_suppressions',{...tenant,email_normalized:'eq.'+draft.recipient,select:'id',limit:'1'}),
    rest('client_recruitment_contacts',{...cf,communication_opt_out:'eq.true',select:'id',limit:'1'}),
    rest('partner_client_activity',{...cf,status:'eq.do_not_contact',select:'id',limit:'1'})
   ];
   if(phone)checks.push(rest('b2b_call_suppressions',{...tenant,phone_normalized:'eq.'+phone,select:'id',limit:'1'}));
   if((await Promise.all(checks)).some(rows=>rows.length))throw Error('Suppression or opt-out recorded.');
   return draft;
  };
  if(vacancy.source_type==='internal_test'||new URL(vacancy.source_url).hostname==='vorlen-workflow-test.invalid')return reply(res,200,{state:'internal_test',dispatch_enabled:false});
  let draft;try{draft=await compliance(client,vacancy)}catch(e){return reply(res,409,{error:e.message,state})}
  const providerPreview=async d=>{
   const r=await fetch(SUPA+'/functions/v1/partner-client-email',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action:'preview',client_id:b.client_id,status:'outreach',recipient:d.recipient,subject:d.subject,message:d.message}),signal:AbortSignal.timeout(10000)});
   if(!r.ok)throw Error('Existing email compliance preview unavailable.');
   const p=await r.json();if(p.send_allowed!==true||p.recipient!==d.recipient||p.subject!==d.subject||typeof p.text!=='string')throw Error('Existing sender has not cleared this email.');
   return {recipient:d.recipient,subject:d.subject,message:d.message,rendered:p.text};
  };
  let preview;try{preview=await providerPreview(draft)}catch(e){return reply(res,409,{error:e.message,state})}
  const approval=events.find(e=>e.event==='approved');
  if(b.action==='preview')return reply(res,200,{state,preview,approval_matches:!!approval&&sameApproval(approval,preview)&&approval.rendered===preview.rendered,dispatch_enabled:process.env.VORLEN_CAMPAIGN_DISPATCH_ENABLED==='true'});
  if(b.action==='approve'){
   if(b.confirmed!==true||!sameApproval(b.preview,preview)||b.preview.rendered!==preview.rendered)return reply(res,409,{error:'Review the exact current recipient and final message first.'});
   if(approval&&!sameApproval(approval,preview)||approval&&approval.rendered!==preview.rendered)return reply(res,409,{error:'Existing approval differs. Stop and review manually.'});
   await insert(eventId(key,'approved'),{event:'approved',...preview,at:new Date().toISOString(),approved_by:user.id});
   return reply(res,200,{state:'approved'});
  }
  if(process.env.VORLEN_CAMPAIGN_DISPATCH_ENABLED!=='true')return reply(res,503,{error:'Live execution disabled.'});
  if(b.confirmed!==true||!approval||!sameApproval(approval,preview)||approval.rendered!==preview.rendered||!sameApproval(b.preview,preview)||b.preview.rendered!==preview.rendered)return reply(res,409,{error:'Exact current message approval and separate dispatch confirmation required.'});
  if(!dispatchWindow())return reply(res,409,{error:'Initial dispatch is limited to UK weekdays 09:00–17:00.'});
  if(executionStatus(await readEvents())!=='approved')return reply(res,409,{error:'Execution state changed; refresh.'});
  let reserved=false;const day=londonDate();
  for(let slot=1;slot<=DAILY_LIMIT;slot++){if(await insert(slotId(profile.company_id,day,slot),{event:'daily_slot',day,slot,execution_key:key},'campaign_execution_slot')){reserved=true;break}}
  if(!reserved)return reply(res,429,{error:'Daily execution limit reached.'});
  if(!await insert(eventId(key,'claimed'),{event:'claimed',at:new Date().toISOString()}))return reply(res,409,{error:'Already claimed. Do not retry.'});
  // A claimed message is never automatically retried, even if provider outcome is unknown.
  try{
   const current=await load(),checked=await compliance(current.client,current.vacancy),latest=await providerPreview(checked);
   const currentEvents=await readEvents();
   if(executionStatus(currentEvents)!=='reconciliation_required'||!sameApproval(approval,latest)||approval.rendered!==latest.rendered)throw Error('Final eligibility changed.');
   const r=await fetch(SUPA+'/functions/v1/partner-client-email',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action:'send',approved:true,client_id:b.client_id,status:'outreach',recipient:latest.recipient,subject:latest.subject,message:latest.message}),signal:AbortSignal.timeout(20000)});
   const result=await r.json();
   if(!r.ok||result.ok!==true||!result.id||result.audit_warning)throw Error('Provider outcome requires reconciliation.');
   const acceptedAt=new Date().toISOString(),dates=followupReviewDates(acceptedAt);
   const sent={event:'sent',provider_id:result.id,accepted_at:acceptedAt,followup_dates:dates};
   if(!await insert(eventId(key,'sent'),sent))throw Error('Sent event already exists; reconcile before contact.');
   return reply(res,200,await reconcile(sent,approval));
  }catch{return reply(res,409,{state:'reconciliation_required',error:'Delivery not confirmed. Do not retry; reconcile existing delivery records manually.'})}
 }catch{return reply(res,500,{error:'Execution request failed. Refresh state before taking any action.'})}
}
