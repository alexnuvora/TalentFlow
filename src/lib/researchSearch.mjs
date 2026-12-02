import {safeSource} from './recruitmentIntelligence.mjs';
export function buildResearchQuery(input){
 const value=(v,max)=>typeof v==='string'?v.trim().replace(/\s+/g,' ').slice(0,max):'';
 if(input?.kind==='hiring'){
  const role=value(input.role,100),location=value(input.location,100);
  if(!role||!location)throw Error('Role and location are required.');
  return [role,location,'UK','careers vacancies'].join(' ');
 }
 if(input?.kind==='contacts'){
  const company=value(input.company,150);
  if(!company)throw Error('Company name is required.');
  return '"'+company.replace(/"/g,'')+'" recruitment careers HR contact official website UK';
 }
 throw Error('Unknown research type.');
}
export function normaliseSearchResults(payload){
 const list=Array.isArray(payload?.web?.results)?payload.web.results:[];
 const seen=new Set(),results=[];
 for(const row of list.slice(0,30)){
  const url=safeSource(row?.url),title=typeof row?.title==='string'?row.title.slice(0,300):'';
  if(!url||!title||seen.has(url))continue;
  seen.add(url);
  results.push({title,url,description:typeof row.description==='string'?row.description.slice(0,500):''});
  if(results.length===20)break;
 }
 return results;
}
