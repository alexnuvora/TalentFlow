import {requireManager} from '../src/lib/intelligenceAuth.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const reply=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))};
export function campaignProxy(operation){return async(req,res)=>{
 if(req.method!=='POST')return reply(res,405,{error:'Method not allowed'});
 const auth=await requireManager(req,{url:SUPA,anon:ANON});if(auth.error)return reply(res,auth.status,{error:auth.error});
 try{
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  const response=await fetch(SUPA+'/functions/v1/recruitment-campaigns',{method:'POST',headers:{...auth.headers,'Content-Type':'application/json'},body:JSON.stringify({operation,body}),redirect:'error',signal:AbortSignal.timeout(55000)});
  const data=await response.json();
  return reply(res,response.status,data);
 }catch{return reply(res,503,{error:'Campaign service unavailable. Refresh state before taking further action.'});}
};}
