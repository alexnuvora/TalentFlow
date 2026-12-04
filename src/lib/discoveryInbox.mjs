import {parseDiscovery,normaliseCompany} from './hiringDiscovery.mjs';
const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const isDiscoveryId=v=>typeof v==='string'&&uuidPattern.test(v);
export function approvedPostingUrl(v){
 try{
  const u=new URL(v),p=u.pathname.split('/').filter(Boolean);
  if(u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(p[0]||''))return false;
  if(['boards.greenhouse.io','job-boards.greenhouse.io'].includes(u.hostname))return p.length===3&&p[1]==='jobs'&&/^\d+$/.test(p[2]);
  if(['jobs.lever.co','jobs.eu.lever.co'].includes(u.hostname))return p.length===2&&/^[A-Za-z0-9_-]{1,80}$/.test(p[1]);
  return false;
 }catch{return false}
}
export function validateDiscoveryBatch(body,now=Date.now()){
 const observed=Date.parse(body?.observed_at);
 if(!Number.isFinite(observed)||observed>now+300000||observed<now-86400000)throw Error('Observation is expired or invalid.');
 const raw=body?.records;
 if(!Array.isArray(raw)||!raw.length||raw.length>100)throw Error('Expected 1–100 observations.');
 const parsed=parseDiscovery(JSON.stringify(raw));
 if(parsed.results.length!==raw.length||parsed.issues.length)throw Error('Invalid or duplicate observation.');
 const urls=new Set();
 for(const row of parsed.results){
  if(!approvedPostingUrl(row.source_url)||urls.has(row.source_url))throw Error('Unapproved or duplicate posting URL.');
  urls.add(row.source_url);
 }
 return {observed_at:new Date(observed).toISOString(),records:parsed.results};
}
export const queueRecord=row=>({company_name:row.employer_name,title:row.title,location:row.location||'',source_url:row.source_url,evidence_excerpt:row.evidence_excerpt});
export function matchesQueueRecord(record,row){
 const q=queueRecord(row);
 return normaliseCompany(record.company_name)===normaliseCompany(q.company_name)&&['title','location','source_url','evidence_excerpt'].every(k=>record[k]===q[k]);
}
export const freshObservation=(value,now=Date.now())=>Number.isFinite(Date.parse(value))&&Date.parse(value)<=now+300000&&Date.parse(value)>now-48*3600000;
