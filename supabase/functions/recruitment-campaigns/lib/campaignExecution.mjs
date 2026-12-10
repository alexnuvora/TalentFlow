import {createHash} from 'node:crypto';
import {classifyOpportunity,draftIntroduction} from './recruitmentIntelligence.mjs';
import {londonDate,addWorkingDays} from './campaignPlan.mjs';
export const DAILY_LIMIT=10;
export function stableId(...parts){
 const h=createHash('sha256').update(JSON.stringify(['vorlen-execution-v1',...parts])).digest('hex');
 return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32);
}
export function executionKey(company,client,vacancy){return stableId('initial',company,client,vacancy)}
export function eventId(key,event){return stableId('event',key,event)}
export function slotId(company,day,slot){return stableId('daily-slot',company,day,slot)}
export function executionStatus(events){
 const types=new Set(events.map(e=>e.event));
 if(types.has('stopped'))return 'stopped';
 if(types.has('sent'))return 'sent';
 if(types.has('claimed'))return 'reconciliation_required';
 if(types.has('approved'))return 'approved';
 return 'draft';
}
export function prepareExecution(client,vacancy,now=Date.now()){
 if(!client||!vacancy||classifyOpportunity(client,[vacancy],now).stage!=='verified')throw Error('Current eligible vacancy evidence required.');
 const recipient=String(client.email||'').trim().toLowerCase();
 if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(recipient))throw Error('A recorded primary business email is required.');
 const assessed=Date.parse(client.email_marketing_assessed_at||'');
 if(client.pecr_subscriber_type!=='corporate'||!['legitimate_interests','consent'].includes(client.email_marketing_basis)||!Number.isFinite(assessed)||assessed>now||String(client.email_marketing_evidence||'').trim().length<20)throw Error('Current corporate email marketing assessment required.');
 const draft=draftIntroduction(client,vacancy,now);
 if(!draft)throw Error('Draft unavailable.');
 return {recipient,subject:draft.subject,message:draft.message};
}
export function dispatchWindow(now=Date.now()){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',weekday:'short',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now));
 const get=k=>parts.find(p=>p.type===k)?.value;
 return !['Sat','Sun'].includes(get('weekday'))&&Number(get('hour'))>=9&&Number(get('hour'))<17;
}
export function followupReviewDates(acceptedAt){const day=londonDate(Date.parse(acceptedAt));return [addWorkingDays(day,3),addWorkingDays(day,7)]}
export function sameApproval(a,b){return a?.recipient===b?.recipient&&a?.subject===b?.subject&&a?.message===b?.message}
