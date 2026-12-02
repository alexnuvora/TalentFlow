import {buildResearchQuery,normaliseSearchResults} from '../src/lib/researchSearch.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const KEY=process.env.BRAVE_SEARCH_API_KEY||'';
const approved=()=>process.env.VORLEN_RESEARCH_PROVIDER_APPROVED==='true';
const json=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store, private');res.end(JSON.stringify(body))};
const recent=new Map();
export default async function handler(req,res){
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
 if(!ANON)return json(res,503,{error:'Authentication not configured.'});
 try{
  const token=String(req.headers.authorization||'').match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return json(res,401,{error:'Sign in required.'});
  const headers={apikey:ANON,authorization:'Bearer '+token};
  const u=await fetch(SUPA+'/auth/v1/user',{headers,signal:AbortSignal.timeout(8000)});
  if(!u.ok)return json(res,401,{error:'Invalid session.'});
  const user=await u.json();
  const p=await fetch(SUPA+'/rest/v1/profiles?'+new URLSearchParams({id:'eq.'+user.id,select:'id,role,company_id'}),{headers,signal:AbortSignal.timeout(8000)});
  if(!p.ok)return json(res,403,{error:'Workspace access unavailable.'});
  const [profile]=await p.json();
  if(!profile?.company_id||!['owner','manager'].includes(profile.role))return json(res,403,{error:'Management access required.'});
  if(!KEY||!approved())return json(res,503,{error:'Live research is disabled until an approved provider agreement and server API key are configured.'});
  let query;try{query=buildResearchQuery(typeof req.body==='string'?JSON.parse(req.body):req.body)}catch{return json(res,400,{error:'Enter valid research criteria.'})}
  const now=Date.now();
  for(const [id,time] of recent)if(now-time>60000)recent.delete(id);
  if(recent.has(profile.id)&&now-recent.get(profile.id)<5000)return json(res,429,{error:'Please allow five seconds between searches.'});
  if(recent.size>=1000)return json(res,429,{error:'Research is temporarily busy.'});
  recent.set(profile.id,now);
  const url=new URL('https://api.search.brave.com/res/v1/web/search');
  url.search=new URLSearchParams({q:query,country:'GB',search_lang:'en',count:'20',safesearch:'strict',result_filter:'web'}).toString();
  const r=await fetch(url,{headers:{Accept:'application/json','X-Subscription-Token':KEY},signal:AbortSignal.timeout(10000)});
  if(!r.ok)return json(res,r.status===429?429:502,{error:'Research provider unavailable or quota reached.'});
  return json(res,200,{results:normaliseSearchResults(await r.json()),verified:false});
 }catch{return json(res,500,{error:'Research search failed. No records were saved.'})}
}
