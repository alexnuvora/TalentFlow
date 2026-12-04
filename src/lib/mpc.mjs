import {classifyOpportunity} from './recruitmentIntelligence.mjs';
import {footer} from './outreachDraft.mjs';
const present=(v,now)=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&Date.parse(v)<=now;
export function mpcEligibility(candidate,now=Date.now()){
 const reasons=[];
 if(!candidate||candidate.stage!=='qualified')reasons.push('Qualified candidate required');
 if(candidate?.erased_at||candidate?.marketing_opt_out_at)reasons.push('Erasure or opt-out recorded');
 if(!present(candidate?.marketing_opt_in_at,now))reasons.push('Marketing preference not opted in');
 if(!present(candidate?.work_seeker_terms_agreed_at,now)||!candidate?.work_seeker_terms_version||!candidate?.work_seeker_terms_evidence)reasons.push('Work-seeker terms evidence required');
 if(!present(candidate?.consent_at,now)||!candidate?.lawful_basis)reasons.push('Candidate permission and lawful basis required');
 if(!candidate?.resume_path)reasons.push('Stored CV required');
 if(candidate?.retention_review_at&&(!Number.isFinite(Date.parse(candidate.retention_review_at))||Date.parse(candidate.retention_review_at)<=now))reasons.push('Retention review required');
 return {eligible:reasons.length===0,reasons};
}
// Explicit occupation phrases only, not names, addresses, protected traits, or candidate scores.
export const occupationGroups=[
 {label:'HGV driving',terms:['hgv','class 1','class 2','lgv','cat c','c+e']},
 {label:'Electrical engineering',terms:['electrical engineer','electrical design','electrical engineering','electrical technician']},
 {label:'Dual-fuel engineering',terms:['dual fuel','dual-fuel','smart meter','meter engineer']},
 {label:'Residential care',terms:['residential care','residential support','support worker','care worker']},
 {label:'Sales',terms:['telesales','sales executive','sales development','business development']},
 {label:'Software engineering',terms:['software engineer','software developer','full stack','full-stack','web developer','.net developer']},
 {label:'Accounting',terms:['accountant','bookkeeper','bookkeeping','payroll','accounts assistant']},
 {label:'Warehouse',terms:['warehouse operative','warehouse supervisor','forklift','warehouse manager']}
];
const normal=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9+]+/g,' ').trim();
const includes=(text,term)=>(' '+normal(text)+' ').includes(' '+normal(term)+' ');
export function occupationMatches(candidate,title){
 const evidence=[candidate?.experience_summary,candidate?.training_qualifications,candidate?.authorisations].filter(Boolean).join(' ');
 return occupationGroups.filter(group=>group.terms.some(t=>includes(evidence,t))&&group.terms.some(t=>includes(title,t))).map(g=>g.label);
}
export function mpcMatches(candidate,clients,vacancies,now=Date.now()){
 if(!mpcEligibility(candidate,now).eligible)return [];
 const byId=new Map(clients.map(c=>[c.id,c]));
 return vacancies.flatMap(v=>{
  const c=byId.get(v.client_id);
  if(!c||classifyOpportunity(c,[v],now).stage!=='verified')return [];
  const groups=occupationMatches(candidate,v.title);
  return groups.length?[{client_id:c.id,vacancy_id:v.id,company_name:c.company_name,title:v.title,location:v.location||'',source_url:v.source_url,groups}]:[];
 }).sort((a,b)=>b.groups.length-a.groups.length||a.company_name.localeCompare(b.company_name)).slice(0,50);
}
export function mpcDraft(candidate,client,vacancy,checks,now=Date.now()){
 if(!mpcEligibility(candidate,now).eligible)throw Error('Candidate eligibility requirements not met.');
 if(!client||!vacancy||classifyOpportunity(client,[vacancy],now).stage!=='verified'||!occupationMatches(candidate,vacancy.title).length)throw Error('Current relevant vacancy evidence is required.');
 if(checks?.specificPermission!==true||checks?.suitabilityReviewed!==true||checks?.availabilityConfirmed!==true||checks?.privacyReviewed!==true)throw Error('Confirm specific candidate authority, availability, suitability and privacy review.');
 const role=String(vacancy.title||'').trim().replace(/[\r\n\t]+/g,' ').slice(0,180);
 if(!role)throw Error('Vacancy title required.');
 return {subject:'Candidate introduction — '+role,message:'Hello,\n\nI came across your advertised '+role+' vacancy. We are currently representing a candidate who has authorised us to explore relevant opportunities and may be interested in this role.\n\nAre you still recruiting, and would you be open to discussing the role requirements? We would only share further candidate information following the appropriate permissions and checks.\n\n'+footer};
}
