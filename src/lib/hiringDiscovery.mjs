import {safeSource} from './recruitmentIntelligence.mjs';

export const normaliseCompany = value => String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
export function parseDiscovery(text) {
 if(typeof text!=='string'||text.length>250000)throw Error('Import must be JSON under 250 KB.');
 let rows;try{rows=JSON.parse(text)}catch{throw Error('Invalid JSON. Expected an array of vacancy objects.')}
 if(!Array.isArray(rows)||rows.length<1||rows.length>100)throw Error('Import between 1 and 100 vacancy records.');
 const seen=new Set(),results=[],issues=[];
 const field=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
 for(let i=0;i<rows.length;i++){
  const r=rows[i];
  const company_name=field(r?.company_name,200),title=field(r?.title,200),location=field(r?.location,200),source_url=safeSource(r?.source_url),evidence_excerpt=field(r?.evidence_excerpt,500);
  if(!company_name||!title||!source_url||!evidence_excerpt||source_url.length>2000){issues.push('Row '+(i+1)+': company, title, valid source URL and evidence required.');continue}
  const key=JSON.stringify([normaliseCompany(company_name),title.toLowerCase(),source_url]);
  if(seen.has(key)){issues.push('Row '+(i+1)+': duplicate ignored.');continue}
  seen.add(key);results.push({company_name,title,location,source_url,evidence_excerpt});
 }
 return {results,issues};
}
export function searchLink(role,location) {
 const query=[role.trim(),location.trim(),'UK','careers','vacancies'].filter(Boolean).join(' ');
 return 'https://www.google.com/search?q='+encodeURIComponent(query);
}
