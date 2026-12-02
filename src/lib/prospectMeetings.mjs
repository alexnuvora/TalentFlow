import {stableId} from './campaignExecution.mjs';
const formatLondon=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const outcomeKinds=['interested','meeting_proposed','meeting_confirmed','meeting_cancelled','meeting_completed','declined'];
const clean=(v,max)=>typeof v==='string'?v.trim().replace(/[\r\n\t]+/g,' ').slice(0,max):'';
export function londonLocal(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('Enter a UK date and time.');
 const base=Date.parse(value+':00Z');
 if(!Number.isFinite(base))throw Error('Invalid date.');
 const matches=[base,base-3600000].filter(t=>{
  const p=formatLondon.formatToParts(new Date(t)),g=k=>p.find(x=>x.type===k)?.value;
  return g('year')+'-'+g('month')+'-'+g('day')+'T'+g('hour')+':'+g('minute')===value;
 });
 if(matches.length!==1)throw Error('Choose an unambiguous valid UK date and time.');
 return new Date(matches[0]).toISOString();
}
export function validateOutcome(input,client,now=Date.now()){
 const kind=input?.kind;
 if(!outcomeKinds.includes(kind)||!client?.id)throw Error('Select an outcome and client.');
 const evidence=clean(input.evidence,1000);
 if(evidence.length<20||input.confirmed!==true)throw Error('Record evidence and confirm the outcome.');
 const excluded=['closed','paused'].includes(client.status)||['do_not_contact','do_not_call','not_interested','wrong_number'].includes(client.call_status);
 if(excluded&&['interested','meeting_proposed','meeting_confirmed'].includes(kind))throw Error('Client is excluded; review existing CRM status first.');
 const result={kind,evidence,at:new Date(now).toISOString()};
 if(['meeting_proposed','meeting_confirmed'].includes(kind)){
  const start=londonLocal(input.start),duration=Number(input.duration);
  if(![15,30,45,60].includes(duration)||Date.parse(start)<=now||Date.parse(start)>now+90*86400000)throw Error('Choose a future UK meeting within 90 days and a supported duration.');
  const mode=input.mode;
  if(!['phone','video','in_person'].includes(mode))throw Error('Select the meeting format.');
  if(kind==='meeting_confirmed'&&input.agreed!==true)throw Error('Confirm the employer agreed to the exact time and format.');
  return {...result,start,end:new Date(Date.parse(start)+duration*60000).toISOString(),mode};
 }
 return result;
}
export function latestOutcomes(rows,meetingOnly=false){
 const map=new Map();
 for(const row of rows){try{
  const e=JSON.parse(row.note);
  if(meetingOnly&&!String(e.kind).startsWith('meeting_'))continue;
  if(!outcomeKinds.includes(e.kind)||!row.client_id||!Number.isFinite(Date.parse(e.at)))continue;
  const prev=map.get(row.client_id);
  if(!prev||e.at>prev.at||(e.at===prev.at&&String(row.id)>prev.id))map.set(row.client_id,{...e,id:row.id,client_id:row.client_id});
 }catch{}}
 return map;
}
export function meetingConflict(outcome,latest,clientId){
 if(!outcome.start||!outcome.end||outcome.kind!=='meeting_confirmed')return false;
 return [...latest.values()].some(e=>e.client_id!==clientId&&e.kind==='meeting_confirmed'&&Date.parse(e.start)<Date.parse(outcome.end)&&Date.parse(e.end)>Date.parse(outcome.start));
}
const esc=v=>String(v||'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
const stamp=v=>new Date(v).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
const fold=line=>{let lines=[],part='',bytes=0;for(const ch of line){const n=new TextEncoder().encode(ch).length;if(bytes+n>75){lines.push(part);part=' ';bytes=1}part+=ch;bytes+=n}lines.push(part);return lines.join('\r\n')};
export function calendarFile(client,outcome,now=Date.now()){
 if(outcome?.kind!=='meeting_confirmed'||!Number.isFinite(Date.parse(outcome.start))||!Number.isFinite(Date.parse(outcome.end))||Date.parse(outcome.end)<=Date.parse(outcome.start))throw Error('Confirmed meeting required.');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Vorlen//Recruitment Intelligence//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+stableId('meeting',client.id,outcome.start)+'@vorlen.co.uk','DTSTAMP:'+stamp(now),'DTSTART:'+stamp(outcome.start),'DTEND:'+stamp(outcome.end),'SUMMARY:'+esc('Vorlen recruitment discussion — '+clean(client.company_name,150)),'DESCRIPTION:'+esc('Internal calendar copy. Format: '+outcome.mode+'. No invitation has been sent.'),'STATUS:CONFIRMED','END:VEVENT','END:VCALENDAR'].map(fold).join('\r\n')+'\r\n';
}
export function conversionMetrics(executionRows,outcomeRows,clients){
 const approved=new Set(),accepted=new Set();
 for(const row of executionRows){try{const e=JSON.parse(row.note);if(e.event==='approved')approved.add(row.client_id);if(e.event==='sent'&&e.provider_id&&Number.isFinite(Date.parse(e.accepted_at)))accepted.add(row.client_id)}catch{}}
 const engaged=new Set(),confirmed=new Set(),completed=new Set();
 for(const row of outcomeRows){try{const e=JSON.parse(row.note);if(!accepted.has(row.client_id))continue;if(['interested','meeting_proposed','meeting_confirmed','meeting_completed'].includes(e.kind))engaged.add(row.client_id);if(['meeting_confirmed','meeting_completed'].includes(e.kind))confirmed.add(row.client_id);if(e.kind==='meeting_completed')completed.add(row.client_id)}catch{}}
 const terms=clients.filter(c=>accepted.has(c.id)&&!!c.terms_accepted_at).length;
 return {approved_clients:approved.size,provider_accepted_clients:accepted.size,engaged_clients:engaged.size,ever_confirmed_meeting_clients:confirmed.size,completed_meeting_clients:completed.size,clients_with_terms:terms};
}
