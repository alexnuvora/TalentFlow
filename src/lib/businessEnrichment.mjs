import {safeSource} from './recruitmentIntelligence.mjs';
export function businessDomain(website){
 const raw=typeof website==='string'?website.trim():'';
 if(!raw)return '';
 const safe=safeSource(/^https?:\/\//i.test(raw)?raw:'https://'+raw);
 if(!safe)return '';
 const host=new URL(safe).hostname.toLowerCase().replace(/^www\./,'');
 if(!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host))return '';
 if(['gmail.com','outlook.com','hotmail.com','yahoo.com','icloud.com','facebook.com','linkedin.com'].includes(host))return '';
 return host;
}
const same=(host,base)=>!!base&&(host===base||host.endsWith('.'+base));
const clean=(x,n)=>typeof x==='string'?x.trim().replace(/[\r\n]+/g,' ').slice(0,n):'';
const companyName=x=>clean(x,200).normalize('NFKC').toLowerCase().replace(/\blimited\b/g,'ltd').replace(/[^a-z0-9]/g,'');
export function companyProfile(data,expectedName,requestedNumber){
 const number=clean(data?.company_number,20).toUpperCase();
 if(!/^[A-Z0-9]{8}$/.test(number)||number!==requestedNumber)return null;
 const name=clean(data.company_name,200),status=clean(data.company_status,60);
 return {number,name,status,nameMatches:!!name&&companyName(name)===companyName(expectedName),source:'https://find-and-update.company-information.service.gov.uk/company/'+number};
}
export function publishedMailboxes(data,domain,now=Date.now()){
 if(!domain||businessDomain(domain)!==domain)return [];
 const rows=Array.isArray(data?.data?.emails)?data.data.emails:[];
 const seen=new Set(),result=[];
 for(const row of rows.slice(0,100)){
  if(row?.type!=='generic'||row.provenance==='inferred')continue;
  const address=clean(row.value,254).toLowerCase();
  if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(address)||!same(address.split('@')[1],domain)||seen.has(address))continue;
  const sources=(Array.isArray(row.sources)?row.sources:[]).slice(0,30).flatMap(s=>{
   const url=safeSource(s?.uri);if(!url||!same(new URL(url).hostname.toLowerCase(),domain)||s.still_on_page!==true)return [];
   const seenAt=Date.parse(s.last_seen_on||'');if(!Number.isFinite(seenAt)||seenAt>now||now-seenAt>90*86400000)return [];
   return [{url,lastSeen:s.last_seen_on}];
  });
  if(!sources.length)continue;
  seen.add(address);
  const confidence=typeof row.confidence==='number'&&Number.isFinite(row.confidence)?Math.max(0,Math.min(100,Math.round(row.confidence))):null;
  const recruitment=/^(?:jobs|careers|recruitment|recruiting|hr|talent|people)(?:[._-][a-z0-9]+)?@/i.test(address);
  result.push({address,sources,providerConfidence:confidence,category:recruitment?'recruitment mailbox':'general business mailbox',authority:'unknown',status:'review_required'});
 }
 return result.sort((a,b)=>Number(b.category==='recruitment mailbox')-Number(a.category==='recruitment mailbox')||(b.providerConfidence??0)-(a.providerConfidence??0)).slice(0,20);
}
