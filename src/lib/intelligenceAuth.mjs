// Shared manager authentication for recruitment intelligence endpoints.
// Authorisation derives from the verified Auth user and current database profile, never request metadata.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export async function requireManager(req,{url,anon,fetcher=fetch}){
 if(!anon)return {status:503,error:'Authentication not configured.'};
 const token=String(req.headers?.authorization||'').match(/^Bearer (\S+)$/i)?.[1];
 if(!token||token.length>16384)return {status:401,error:'Sign in required.'};
 const headers={apikey:anon,authorization:'Bearer '+token};
 const opts={headers,signal:AbortSignal.timeout(8000),redirect:'error',cache:'no-store'};
 try{
  const auth=await fetcher(url+'/auth/v1/user',opts);
  if(!auth.ok)return {status:auth.status===401||auth.status===403?401:503,error:'Session verification unavailable or invalid.'};
  const user=await auth.json();
  if(!uuid(user?.id)||user.is_anonymous===true)return {status:401,error:'Invalid session.'};
  const result=await fetcher(url+'/rest/v1/profiles?'+new URLSearchParams({id:'eq.'+user.id,select:'id,company_id,role',limit:'2'}),opts);
  if(!result.ok)return {status:403,error:'Workspace access unavailable.'};
  const rows=await result.json(),profile=Array.isArray(rows)&&rows.length===1?rows[0]:null;
  if(!profile||profile.id!==user.id||!uuid(profile.company_id)||!['owner','manager'].includes(profile.role))return {status:403,error:'Management access required.'};
  const gate=await fetcher(url+'/rest/v1/rpc/is_manager',{...opts,method:'POST',headers:{...headers,'Content-Type':'application/json'},body:'{}'});
  if(!gate.ok||await gate.json()!==true)return {status:403,error:'Management access unavailable.'};
  const company=await fetcher(url+'/rest/v1/rpc/current_company_id',{...opts,method:'POST',headers:{...headers,'Content-Type':'application/json'},body:'{}'});
  if(!company.ok||await company.json()!==profile.company_id)return {status:403,error:'Workspace context changed.'};
  return {user,profile,headers,token};
 }catch{return {status:503,error:'Authentication verification unavailable.'}}
}
