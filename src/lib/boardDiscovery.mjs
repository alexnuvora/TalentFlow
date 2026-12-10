import {boundedJson} from './automatedHiringDiscovery.mjs';
const hosts={ 'boards.greenhouse.io':'greenhouse','job-boards.greenhouse.io':'greenhouse','jobs.lever.co':'lever','jobs.eu.lever.co':'lever_eu' };
const token=/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
export const MAX_QUERIES=8;
export function boardCandidate(raw){
 try{
  if(typeof raw!=='string'||raw.length>2000)return null;
  const url=new URL(raw),p=url.pathname.split('/').filter(Boolean);
  if(url.protocol!=='https:'||url.port||url.username||url.password||!Object.hasOwn(hosts,url.hostname)||!token.test(p[0]||''))return null;
  const provider=hosts[url.hostname],board_token=p[0];
  if(provider==='greenhouse'?(p.length!==3||p[1]!=='jobs'||!/^\d+$/.test(p[2])):(p.length!==2||! /^[A-Za-z0-9_-]{1,80}$/.test(p[1])))return null;
  url.search='';url.hash='';return {provider,board_token,source_url:url.href};
 }catch{return null}
}
const clean=v=>typeof v==='string'?v.trim().replace(/\s+/g,' '):'';
export function validateBoardSearchConfig(raw){
 if(typeof raw!=='string'||raw.length>12000)throw Error('Invalid board search configuration.');
 let c;try{c=JSON.parse(raw)}catch{throw Error('Invalid board search configuration.')}
 if(c?.approved!==true||typeof c.permission_reference!=='string'||!c.permission_reference.trim()||c.permission_reference.length>300)throw Error('Commercial search and storage permission required.');
 if(!Array.isArray(c.queries)||!c.queries.length||c.queries.length>MAX_QUERIES)throw Error('Configure 1–8 search queries.');
 const seen=new Set();
 const queries=c.queries.map(q=>{
  const role=clean(q?.role),location=clean(q?.location),host=q?.host;
  if(!role||role.length>100||!location||location.length>100||!Object.hasOwn(hosts,host)||! /^[\p{L}\p{N} &,'()./-]+$/u.test(role)||! /^[\p{L}\p{N} &,'()./-]+$/u.test(location))throw Error('Invalid role, location or board host.');
  const key=JSON.stringify([role.toLowerCase(),location.toLowerCase(),host]);if(seen.has(key))throw Error('Duplicate search query.');seen.add(key);
  return {role,location,host};
 });
 return {permission_reference:c.permission_reference.trim(),queries};
}
export function searchUrl(query){
 const u=new URL('https://api.search.brave.com/res/v1/web/search');
 u.search=new URLSearchParams({q:query.role+' '+query.location+' UK site:'+query.host,country:'GB',search_lang:'en',count:'20',safesearch:'strict',result_filter:'web',freshness:'pm'}).toString();return u.href;
}
export function extractBoardCandidates(payload,query){
 if(!Array.isArray(payload?.web?.results))throw Error('Search results unavailable.');
 const candidates=[],seen=new Set();
 for(const r of payload.web.results.slice(0,20)){
  const c=boardCandidate(r?.url);
  if(!c||new URL(c.source_url).hostname!==query.host)continue;
  const key=c.provider+':'+c.board_token.toLowerCase();if(seen.has(key))continue;seen.add(key);
  // Do not copy search descriptions, infer company identity or assert the advert remains open.
  candidates.push(c);
 }
 return candidates;
}
export async function collectBoardCandidates(config,{key,fetcher=fetch,clock=()=>new Date(),pause=()=>new Promise(r=>setTimeout(r,1100))}={}){
 if(!key)throw Error('Search key unavailable.');
 const results=[],seen=new Set(),status=[];
 for(let i=0;i<config.queries.length;i++){
  if(i)await pause();
  const q=config.queries[i];
  try{
   const r=await fetcher(searchUrl(q),{headers:{Accept:'application/json','X-Subscription-Token':key},redirect:'error',signal:AbortSignal.timeout(8000)});
   if(r.status===429){status.push({query:q,state:'rate_limited'});break}
   if(r.status===401||r.status===403){status.push({query:q,state:'unauthorized'});break}
   const rows=extractBoardCandidates(await boundedJson(r),q);
   let added=0;for(const c of rows){const k=c.provider+':'+c.board_token.toLowerCase();if(!seen.has(k)){seen.add(k);results.push(c);added++}}
   status.push({query:q,state:'success',added});
  }catch{status.push({query:q,state:'failed'})}
 }
 return {observed_at:clock().toISOString(),complete:status.length===config.queries.length&&status.every(s=>s.state==='success'),queries:status,candidates:results,verified:false};
}
export function validateBoardBatch(body,now=Date.now()){
 const t=Date.parse(body?.observed_at);
 if(!Number.isFinite(t)||t<now-86400000||t>now+300000||!Array.isArray(body?.records)||!body.records.length||body.records.length>100)throw Error('Invalid candidate batch.');
 const records=[],seen=new Set();
 for(const row of body.records){
  const c=boardCandidate(row?.source_url);
  if(!c||c.source_url!==row.source_url||c.provider!==row.provider||c.board_token!==row.board_token)throw Error('Invalid board identity.');
  const key=c.provider+':'+c.board_token.toLowerCase();if(seen.has(key))throw Error('Duplicate board.');seen.add(key);records.push(c);
 }
 return {observed_at:new Date(t).toISOString(),records};
}
