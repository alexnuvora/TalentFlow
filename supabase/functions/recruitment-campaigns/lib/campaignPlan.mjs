import {classifyOpportunity,draftIntroduction} from './recruitmentIntelligence.mjs';
import {footer} from './outreachDraft.mjs';
export const stopReasons=['reply_received','opt_out','delivery_failure','client_excluded','vacancy_expired','compliance_unconfirmed','inbox_not_checked'];
function dateValue(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('Select a valid calendar date.');
 const d=new Date(value+'T12:00:00Z');
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)throw Error('Select a valid calendar date.');
 return d;
}
export function addWorkingDays(date,days){
 const d=dateValue(date);
 if(!Number.isInteger(days)||days<0||days>90)throw Error('Invalid working-day interval.');
 while(days>0){d.setUTCDate(d.getUTCDate()+1);if(d.getUTCDay()!==0&&d.getUTCDay()!==6)days--}
 return d.toISOString().slice(0,10);
}
export function londonDate(now=Date.now()){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now));
 const get=k=>parts.find(x=>x.type===k)?.value;
 return get('year')+'-'+get('month')+'-'+get('day');
}
export function campaignPlan(name,start,targets,now=Date.now()){
 const label=typeof name==='string'?name.trim().replace(/[\r\n]+/g,' '):'';
 if(!label||label.length>100)throw Error('Campaign name must be 1–100 characters.');
 const date=dateValue(start),today=londonDate(now);
 if(start<today||date.getTime()>new Date(today+'T12:00:00Z').getTime()+90*86400000)throw Error('Start date must be within the next 90 days.');
 if([0,6].includes(date.getUTCDay()))throw Error('Choose a weekday for initial review.');
 if(!Array.isArray(targets)||targets.length<1||targets.length>25)throw Error('Select 1–25 companies.');
 const seen=new Set();
 const entries=targets.map(({client,vacancy})=>{
  if(!client?.id||!vacancy?.id||seen.has(client.id))throw Error('Choose one vacancy per company.');
  seen.add(client.id);
  if(classifyOpportunity(client,[vacancy],now).stage!=='verified')throw Error('All target companies need current verified evidence.');
  const initial=draftIntroduction(client,vacancy,now);
  if(!initial)throw Error('Unable to prepare an evidence-based introduction.');
  const role=String(vacancy.title).trim().replace(/[\r\n]+/g,' ');
  return {client_id:client.id,vacancy_id:vacancy.id,company_name:client.company_name,role,source_url:vacancy.source_url,expires_at:vacancy.expires_at,steps:[
   {day:0,date:start,kind:'initial',subject:initial.subject,message:initial.message},
   {day:3,date:addWorkingDays(start,3),kind:'follow_up',subject:'Following up on '+role,message:'Hello,\n\nI wanted to check whether recruitment for '+role+' is still ongoing. If you would like to discuss external recruitment support, I would be happy to arrange a brief conversation.\n\n'+footer},
   {day:7,date:addWorkingDays(start,7),kind:'final_follow_up',subject:'Recruitment support for '+role,message:'Hello,\n\nI wanted to make one final enquiry about your '+role+' vacancy. If your recruitment needs have changed, no problem. If you would like to discuss support in future, please let us know.\n\n'+footer}
  ]};
 });
 return {name:label,start,timezone:'Europe/London',status:'draft_only',entries};
}
export function reviewGate(flags={}){
 const blockers=[];
 if(flags.replyReceived)blockers.push('reply_received');
 if(flags.optOut)blockers.push('opt_out');
 if(flags.deliveryFailure)blockers.push('delivery_failure');
 if(flags.clientExcluded)blockers.push('client_excluded');
 if(flags.vacancyCurrent!==true)blockers.push('vacancy_expired');
 if(flags.complianceConfirmed!==true)blockers.push('compliance_unconfirmed');
 if(flags.inboxChecked!==true)blockers.push('inbox_not_checked');
 return {reviewable:blockers.length===0,blockers};
}
export function planNote(plan,entry,planId){
 return ['DRAFT CAMPAIGN PLAN — NO AUTOMATIC SENDING','Plan: '+plan.name,'Reference: '+planId,'Vacancy: '+entry.role,'Source: '+entry.source_url,'Evidence expires: '+entry.expires_at,'Dates are review reminders only (UK weekdays; bank holidays excluded from calculation).',...entry.steps.map(s=>s.date+' | '+s.kind+'\nSubject: '+s.subject+'\n'+s.message),'Before each step: revalidate vacancy, check current compliance and suppression, review mailbox for replies, stop on opt-out or failed delivery. Follow-ups depend on an initial message actually being sent. No contact consent or sending approval recorded.'].join('\n\n');
}
