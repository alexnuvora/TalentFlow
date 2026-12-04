import {timingSafeEqual} from 'node:crypto';
import {requireManager} from '../src/lib/intelligenceAuth.mjs';
import {validateBoardBatch} from '../src/lib/boardDiscovery.mjs';
import {isDiscoveryId,validateDiscoveryBatch,freshObservation} from '../src/lib/discoveryInbox.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
const timestamp=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
const fields='id,employer_name,title,location,source_url,evidence_excerpt,first_seen_at,last_seen_at,status';
const send=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store, private');res.end(JSON.stringify(body))};
const sameSecret=(provided,expected)=>{
 if(typeof provided!=='string'||typeof expected!=='string'||expected.length<32||provided.length>512||expected.length>512)return false;
 const a=Buffer.from(provided),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b);
};
const service={apikey:SERVICE,authorization:'Bearer '+SERVICE,'content-type':'application/json'};
async function rest(table,params,headers,options={}){
 const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{...options,headers:{...headers,...options.headers},signal:AbortSignal.timeout(8000),redirect:'error',cache:'no-store'});
 if(!r.ok)throw Error('Queue database unavailable.');
 return r.json();
}
export function createInboxHandler({manager=requireManager,db=rest,clock=Date.now,configuration=()=>({anon:ANON,service:SERVICE,enabled:process.env.VORLEN_DISCOVERY_QUEUE_ENABLED==='true',company:process.env.VORLEN_DISCOVERY_QUEUE_COMPANY_ID,secret:process.env.VORLEN_DISCOVERY_QUEUE_SECRET,boardEnabled:process.env.VORLEN_BOARD_DISCOVERY_ENABLED==='true',boardSecret:process.env.VORLEN_BOARD_DISCOVERY_SECRET})}={}){
 return async (req,res)=>{
  if(req.method!=='POST')return send(res,405,{error:'Method not allowed'});
  let b;try{b=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!b||typeof b!=='object'||JSON.stringify(b).length>250000)throw Error()}catch{return send(res,400,{error:'Invalid request.'})}
  const cfg=configuration();
  try{
   if(b.action==='ingest'||b.action==='ingest-boards'){
    const boards=b.action==='ingest-boards';
    const supplied=typeof req.headers?.authorization==='string'?req.headers.authorization.match(/^Bearer (\S+)$/i)?.[1]:null;
    if(!sameSecret(supplied,boards?cfg.boardSecret:cfg.secret))return send(res,401,{error:'Collector authorization required.'});
    if(!(boards?cfg.boardEnabled:cfg.enabled)||!cfg.service||!isDiscoveryId(cfg.company))return send(res,503,{error:'Collector is disabled.'});
    let batch;try{batch=(boards?validateBoardBatch:validateDiscoveryBatch)(b,clock())}catch{return send(res,400,{error:'Invalid approved-feed review batch.'})}
    const count=await db(boards?'rpc/ingest_hiring_board_candidates':'rpc/ingest_hiring_discovery',{},service,{method:'POST',body:JSON.stringify({p_company:cfg.company,p_observed_at:batch.observed_at,p_records:batch.records})});
    if(!Number.isInteger(count)||count<0||count>batch.records.length)throw Error('Invalid persistence result.');
    return send(res,200,{observations:batch.records.length,changed:count,verified:false,outreach:false});
   }
   if(!cfg.anon)return send(res,503,{error:'Authentication not configured.'});
   const auth=await manager(req,{url:SUPA,anon:cfg.anon});
   if(auth.error)return send(res,auth.status,{error:auth.error});
   const tenant={company_id:'eq.'+auth.profile.company_id};
   if(b.action==='list-boards'){
    const rows=await db('hiring_board_candidates',{...tenant,status:'eq.pending',select:'id,provider,board_token,source_url,first_seen_at,last_seen_at',order:'last_seen_at.desc,id.desc',limit:'101'},auth.headers);
    return send(res,200,{rows:rows.slice(0,100),more:rows.length>100,verified:false});
   }
   if(b.action==='list'){
    const filter={...tenant,status:'eq.pending',select:fields,order:'last_seen_at.desc,id.desc',limit:'101'};
    const rows=await db('hiring_discovery_inbox',filter,auth.headers);
    return send(res,200,{rows:rows.slice(0,100).map(r=>({...r,fresh:freshObservation(r.last_seen_at,clock())})),more:rows.length>100,verified:false});
   }
   if(b.action==='dismiss'||b.action==='dismiss-board'){
    if(!cfg.service)return send(res,503,{error:'Queue updates not configured.'});
    if(!isDiscoveryId(b.id)||!timestamp(b.last_seen_at))return send(res,400,{error:'Invalid queue item.'});
    const rows=await db(b.action==='dismiss-board'?'hiring_board_candidates':'hiring_discovery_inbox',{...tenant,id:'eq.'+b.id,status:'eq.pending',last_seen_at:'eq.'+b.last_seen_at,select:'id'},service,{method:'PATCH',headers:{prefer:'return=representation'},body:JSON.stringify({status:'dismissed',reviewed_by:auth.user.id,reviewed_at:new Date(clock()).toISOString()})});
    if(rows.length!==1)return send(res,409,{error:'Queue item changed. Refresh before reviewing.'});
    return send(res,200,{dismissed:true});
   }
   return send(res,400,{error:'Unknown queue action.'});
  }catch{return send(res,503,{error:'Discovery queue unavailable. No outreach was initiated.'})}
 };
}
export default createInboxHandler();
