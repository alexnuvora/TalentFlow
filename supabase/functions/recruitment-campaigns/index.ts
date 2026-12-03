import plan from './campaign-plan.mjs';
import execution from './campaign-execution.mjs';
import tracking from './campaign-tracking.mjs';
const handlers=new Map([['campaign-plan',plan],['campaign-execution',execution],['campaign-tracking',tracking]]);
const fail=(status:number,error:string)=>new Response(JSON.stringify({error}),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
Deno.serve(async req=>{
 if(req.method!=='POST')return fail(405,'Method not allowed');
 const authorization=req.headers.get('authorization')||'';
 if(!/^Bearer \S+$/i.test(authorization)||authorization.length>16391)return fail(401,'Sign in required.');
 try{
  const text=await req.text();if(text.length>100000)return fail(413,'Request too large.');
  let payload;try{payload=JSON.parse(text)}catch{return fail(400,'Invalid JSON.');}
  const handler=handlers.get(payload?.operation);if(!handler)return fail(404,'Unknown campaign operation.');
  let status=500,body='{"error":"Campaign response unavailable."}';const headers=new Headers({'Content-Type':'application/json','Cache-Control':'no-store'});
  const res={statusCode:500,setHeader(k:string,v:string){headers.set(k,v)},end(s:string){status=this.statusCode;body=s}};
  await handler({method:'POST',headers:{authorization},body:payload.body},res);
  return new Response(body,{status,headers});
 }catch{return fail(500,'Campaign request failed.');}
});
