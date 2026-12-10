// Bounded, read-only ingestion of explicitly approved public employer ATS feeds.
// No arbitrary URLs, contacts, application submissions, inferred identities or CRM writes.
import {normaliseCompany,parseDiscovery} from './hiringDiscovery.mjs';
export const MAX_SOURCES=12,MAX_JOBS_PER_SOURCE=1000,MAX_RECORDS=1200,MAX_BYTES=2*1024*1024;
const tokenPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
const providers={
 greenhouse:{api:'https://boards-api.greenhouse.io/v1/boards/',suffix:'/jobs',hosts:['boards.greenhouse.io','job-boards.greenhouse.io']},
 lever:{api:'https://api.lever.co/v0/postings/',suffix:'?mode=json',hosts:['jobs.lever.co']},
 lever_eu:{api:'https://api.eu.lever.co/v0/postings/',suffix:'?mode=json',hosts:['jobs.eu.lever.co']}
};
const field=(v,n)=>typeof v==='string'&&v.trim()&&v.trim().length<=n?v.trim():'';
const clean=v=>typeof v==='string'?v.trim().replace(/\s+/g,' '):'';
export function validateSources(raw){
 if(typeof raw!=='string'||raw.length>24000)throw Error('Approved source configuration required.');
 let list;try{list=JSON.parse(raw)}catch{throw Error('Invalid approved source configuration.')}
 if(!Array.isArray(list)||!list.length||list.length>MAX_SOURCES)throw Error('Configure between 1 and '+MAX_SOURCES+' approved employer feeds.');
 const seen=new Set();
 return list.map(s=>{
  const provider=s?.provider,token=s?.board_token,company_name=field(s?.company_name,200),permission_reference=field(s?.permission_reference,300);
  if(!Object.hasOwn(providers,provider)||typeof token!=='string'||!tokenPattern.test(token)||!company_name||!permission_reference||s.approved!==true)throw Error('Every employer feed needs a supported provider, board token, confirmed company and explicit permission reference.');
  const key=provider+':'+token.toLowerCase();if(seen.has(key))throw Error('Duplicate employer feed.');seen.add(key);
  const locations=s.locations??[];
  if(!Array.isArray(locations)||locations.length>20||locations.some(x=>!field(x,100)))throw Error('Invalid location filters.');
  return {provider,board_token:token,company_name,permission_reference,locations:locations.map(x=>x.trim().toLowerCase())};
 });
}
export function feedUrl(source){
 const p=providers[source.provider];
 if(!p||!tokenPattern.test(source.board_token))throw Error('Invalid source.');
 return p.api+encodeURIComponent(source.board_token)+p.suffix;
}
function postingUrl(raw,s,id){
 try{
  const u=new URL(raw);
  const path=u.pathname.split('/').filter(Boolean),p=providers[s.provider];
  if(u.protocol!=='https:'||u.port||u.username||u.password||!p.hosts.includes(u.hostname)||path[0]?.toLowerCase()!==s.board_token.toLowerCase())return null;
  if(s.provider==='greenhouse'?(path.length!==3||path[1]!=='jobs'||path[2]!==id):(path.length!==2||path[1]!==id))return null;
  // Canonical hosted job URL; do not retain tracking parameters or fragments.
  u.search='';u.hash='';return u.href;
 }catch{return null}
}
export function extractFeed(source,payload){
 const greenhouse=source.provider==='greenhouse';
 const rows=greenhouse?payload?.jobs:payload;
 if(!Array.isArray(rows))throw Error('Unexpected feed format.');
 if(rows.length>MAX_JOBS_PER_SOURCE)throw Error('Feed exceeds safe processing capacity.');
 const seen=new Set(),records=[],issues={invalid:0,filtered:0,duplicate:0};
 for(const row of rows){
  const id=greenhouse?(Number.isSafeInteger(row?.id)&&row.id>0?String(row.id):''):field(row?.id,80);
  if(!id||(greenhouse?!/^\d+$/.test(id):!/^[A-Za-z0-9_-]+$/.test(id))){issues.invalid++;continue}
  const title=field(clean(greenhouse?row.title:row.text),200),location=field(clean(greenhouse?row.location?.name:row.categories?.location),200);
  const url=postingUrl(greenhouse?row.absolute_url:row.hostedUrl,source,id);
  if(!title||!url){issues.invalid++;continue}
  // A filter is a literal substring of the provider's stated location, not inferred geography.
  if(source.locations.length&&!source.locations.some(x=>location.toLowerCase().includes(x))){issues.filtered++;continue}
  if(seen.has(url)){issues.duplicate++;continue}seen.add(url);
  records.push({company_name:source.company_name,title,location,source_url:url,evidence_excerpt:'Published job-board title: '+title+(location?' | Stated location: '+location:'')});
 }
 return {records,issues,observed:rows.length};
}
export async function boundedJson(response){
 if(!response.ok)throw Error('Feed HTTP '+response.status+'.');
 const type=response.headers.get('content-type')||'';
 if(!/^(application\/json|[^;]+\+json)(?:\s*;|$)/i.test(type))throw Error('Unexpected feed content type.');
 const declared=Number(response.headers.get('content-length')||0);if(declared>MAX_BYTES)throw Error('Feed response too large.');
 if(!response.body)throw Error('Feed body missing.');
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw Error('Feed response too large.')}chunks.push(value)}}finally{reader.releaseLock()}
 const all=new Uint8Array(size);let offset=0;for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.byteLength}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all));
}
export async function collectHiringFeeds(sources,{fetcher=fetch,now=()=>new Date(),signal=AbortSignal.timeout(90000)}={}){
 const started=now().toISOString(),status=[],records=[],seen=new Set();let truncated=false;
 for(const source of sources){
  const label={provider:source.provider,board_token:source.board_token,company_name:source.company_name,permission_reference:source.permission_reference};
  try{
   const response=await fetcher(feedUrl(source),{method:'GET',redirect:'error',headers:{Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(6000)])});
   const result=extractFeed(source,await boundedJson(response));
   let added=0,duplicates=0;
   for(const row of result.records){
    const key=JSON.stringify([normaliseCompany(row.company_name),row.source_url]);
    if(seen.has(key)){duplicates++;continue}
    if(records.length>=MAX_RECORDS){truncated=true;continue}
    seen.add(key);records.push(row);added++;
   }
   status.push({...label,state:'success',observed:result.observed,added,duplicate:duplicates+result.issues.duplicate,filtered:result.issues.filtered,invalid:result.issues.invalid});
  }catch{status.push({...label,state:'failed',reason:'Feed unavailable, invalid, redirected or over capacity.'})}
 }
 const batches=[];for(let i=0;i<records.length;i+=100){
  const batch=records.slice(i,i+100),checked=parseDiscovery(JSON.stringify(batch));
  if(checked.results.length!==batch.length||checked.issues.length)throw Error('Export validation failed.');
  batches.push(checked.results);
 }
 return {manifest:{format_version:1,started_at:started,finished_at:now().toISOString(),complete:!truncated&&status.every(s=>s.state==='success'&&s.invalid===0),truncated,sources:status,records:records.length,batches:batches.length,verified:false,crm_writes:false},batches};
}
