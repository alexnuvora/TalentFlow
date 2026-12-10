import {businessDomain} from './businessEnrichment.mjs';
import {safeSource} from './recruitmentIntelligence.mjs';
const clean=(v,n)=>typeof v==='string'&&v.trim().length<=n?v.trim().replace(/\s+/g,' '):'';
const email=v=>clean(v,254).toLowerCase();
const same=(host,domain)=>host===domain||host.endsWith('.'+domain);
const mailboxPattern=/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const generic=/^(info|hello|contact|careers|jobs|hr|recruitment|recruiting|talent|people|admin|sales|support)(?:[._+-][a-z0-9]+)?@/i;
// Role relevance is a transparent title heuristic, never a claim of actual hiring authority.
export function hiringRole(position){
 const p=clean(position,150).toLowerCase();
 if(!p||/\b(former|retired|student|intern|assistant to|ex[- ]|freelance|consultant)\b/.test(p))return null;
 if(/\b(talent acquisition|recruitment|recruiting|resourcing)\b/.test(p)&&/\b(head|director|lead|manager|chief|partner|vice president|vp)\b/.test(p))return {category:'Recruitment leadership',priority:3};
 if(/\b(hr|human resources|people|personnel)\b/.test(p)&&/\b(head|director|lead|manager|chief|partner|vice president|vp)\b/.test(p))return {category:'HR / people leadership',priority:2};
 if(/\b(recruiter|talent acquisition|recruitment|resourcing)\b/.test(p))return {category:'Recruitment professional',priority:1};
 return null;
}
export function namedHiringContacts(payload,domain,now=Date.now()){
 if(!domain||businessDomain(domain)!==domain)return [];
 const data=payload?.data;
 if(!data||String(data.domain||'').toLowerCase()!==domain||!Array.isArray(data.emails))return [];
 const seen=new Set(),out=[];
 for(const row of data.emails.slice(0,100)){
  if(row?.type!=='personal'||row.provenance!=='found')continue;
  const first=clean(row.first_name,80),last=clean(row.last_name,80),position=clean(row.position,150),address=email(row.value),role=hiringRole(position);
  if(!first||!last||!role||!mailboxPattern.test(address)||generic.test(address)||!same(address.split('@')[1],domain)||seen.has(address))continue;
  const sources=[];
  for(const s of (Array.isArray(row.sources)?row.sources:[]).slice(0,30)){
   const url=safeSource(s?.uri),seenAt=Date.parse(s?.last_seen_on||'');
   if(!url||!same(new URL(url).hostname.toLowerCase(),domain)||s.still_on_page!==true||!Number.isFinite(seenAt)||seenAt>now||now-seenAt>90*86400000)continue;
   sources.push({url,lastSeen:s.last_seen_on});
  }
  if(!sources.length)continue;
  seen.add(address);
  const confidence=typeof row.confidence==='number'&&Number.isFinite(row.confidence)?Math.max(0,Math.min(100,Math.round(row.confidence))):null;
  out.push({name:first+' '+last,role_title:position,address,category:role.category,priority:role.priority,providerConfidence:confidence,sources,authority:'unconfirmed',status:'review_required'});
 }
 return out.sort((a,b)=>b.priority-a.priority||(b.providerConfidence??0)-(a.providerConfidence??0)||a.name.localeCompare(b.name)).slice(0,10);
}
export function technicalVerification(payload,expected){
 const d=payload?.data;
 if(!d||email(d.email)!==expected)return null;
 const status=clean(d.status,30).toLowerCase();
 const known=['valid','invalid','accept_all','webmail','disposable','unknown','blocked'];
 return {status:known.includes(status)?status:'unknown',deliverability:status==='valid'&&d.accept_all===false&&d.disposable===false&&d.webmail===false?'provider_valid':status==='invalid'?'invalid':'unconfirmed',verifiedContact:false,permissionToContact:false};
}
