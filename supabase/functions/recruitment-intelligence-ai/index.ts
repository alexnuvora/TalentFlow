import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.57.0';
import {outreachContext,outreachPrompt,validateOutreach,agnesConfigured,agnesReadiness} from '../_shared/intelligence-outreach.mjs';
import {requirementContext,requirementPrompt,validateRequirements} from '../_shared/intelligence-requirements.mjs';
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const outreachRecent=new Map<string,number>();
class AiProviderError extends Error{constructor(message:string,public status=502){super(message)}}
async function ai(prompt:string,_action:string,system:string){
 const base=Deno.env.get('AI_BASE_URL'),model=Deno.env.get('AI_MODEL'),key=Deno.env.get('AI_API_KEY');
 if(!agnesConfigured(base,model,key))throw new AiProviderError('AI service is not configured.',503);
 const r=await fetch('https://apihub.agnes-ai.com/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model,temperature:0,response_format:{type:'json_object'},messages:[{role:'system',content:system},{role:'user',content:prompt}]})});
 if(!r.ok)throw new AiProviderError('AI service request failed.',502);
 const x=await r.json(),content=x?.choices?.[0]?.message?.content;
 if(typeof content!=='string'||content.length>8000)throw new AiProviderError('AI service returned an invalid response.',502);
 try{return JSON.parse(content)}catch{throw new AiProviderError('AI service returned invalid JSON.',502)}
}
Deno.serve(async req=>{
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 try{
  const auth=req.headers.get('Authorization')||'',token=auth.match(/^Bearer (\S+)$/i)?.[1];
  if(!token||token.length>16384)return json({error:'Authentication required'},401);
  const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY');
  if(!url||!anon)return json({error:'Workspace configuration unavailable.'},503);
  const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
  const udb=createClient(url,anon,{...opts,global:{headers:{Authorization:'Bearer '+token}}});
  const {data:{user},error:authError}=await udb.auth.getUser(token);
  if(authError||!user||user.is_anonymous)return json({error:'Authentication required'},401);
  const {data:p,error:profileError}=await udb.from('profiles').select('company_id,role').eq('id',user.id).maybeSingle();
  if(profileError||!p||!p.company_id||!['owner','manager'].includes(p.role))return json({error:'Management access required'},403);
  const raw=await req.text();if(raw.length>8192)return json({error:'Request too large'},413);
  let b;try{b=JSON.parse(raw)}catch{return json({error:'Invalid JSON'},400)}
  const action=b?.action;
  if(action==='intelligence_requirements'){
   const[{data:manager,error:me},{data:company,error:ce}]=await Promise.all([udb.rpc('is_manager'),udb.rpc('current_company_id')]);
   if(me||ce||manager!==true||company!==p.company_id)return json({error:'Workspace management approval required.'},403);
   if(Deno.env.get('VORLEN_AI_REQUIREMENTS_APPROVED')!=='true')return json({error:'AI requirement extraction is disabled.'},503);
   const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
   if(!uuid(b.client_id)||!uuid(b.vacancy_id)||b.public_evidence_confirmed!==true)return json({error:'Confirm public vacancy evidence and permitted processing.'},400);
   const[{data:client,error:cle},{data:vacancy,error:ve}]=await Promise.all([
    udb.from('clients').select('id,company_name,status,call_status').eq('id',b.client_id).eq('company_id',p.company_id).maybeSingle(),
    udb.from('client_external_vacancies').select('id,client_id,title,location,source_url,source_type,evidence_excerpt,status,last_verified_at,expires_at').eq('id',b.vacancy_id).eq('company_id',p.company_id).eq('client_id',b.client_id).maybeSingle()
   ]);
   if(cle||ve)return json({error:'Evidence lookup failed.'},503);
   if(!client||!vacancy)return json({error:'Client or vacancy not found.'},404);
   let context;try{outreachContext(client,vacancy,'consultative');context=requirementContext(vacancy)}catch{return json({error:'Current public vacancy evidence required.'},409)}
   const now=Date.now();for(const [id,t] of outreachRecent)if(now-t>60000)outreachRecent.delete(id);
   if((outreachRecent.has(user.id)&&now-outreachRecent.get(user.id)!<10000)||outreachRecent.size>=1000)return json({error:'AI extraction temporarily throttled.'},429);
   outreachRecent.set(user.id,now);
   const prompt=requirementPrompt(context),raw=await ai(prompt.user,'intelligence_requirements',prompt.system);
   let requirements;try{requirements=validateRequirements(raw,context)}catch{return json({error:'Extracted requirements did not pass evidence validation.'},422)}
   return json({requirements,review_required:true,candidate_data_sent:false,source_version:vacancy.last_verified_at});
  }
  if(action==='intelligence_outreach'||action==='intelligence_outreach_status'){
    if(!p||!['owner','manager'].includes(p.role)||user.is_anonymous)return json({error:'Management access required'},403);
    const[{data:manager,error:managerError},{data:company,error:companyError}]=await Promise.all([udb.rpc('is_manager'),udb.rpc('current_company_id')]);
    if(managerError||companyError||manager!==true||company!==p.company_id)return json({error:'Workspace management approval required.'},403);
    if(action==='intelligence_outreach_status')return json(agnesReadiness({base:Deno.env.get('AI_BASE_URL'),model:Deno.env.get('AI_MODEL'),key:Deno.env.get('AI_API_KEY'),approved:Deno.env.get('VORLEN_AI_OUTREACH_APPROVED')!=='false'}));
    if(Deno.env.get('VORLEN_AI_OUTREACH_APPROVED')==='false'||!agnesConfigured(Deno.env.get('AI_BASE_URL'),Deno.env.get('AI_MODEL'),Deno.env.get('AI_API_KEY')))return json({error:'AI drafting is disabled or not configured.'},503);
    const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    if(!uuid(b.client_id)||!uuid(b.vacancy_id))return json({error:'Select a client and vacancy.'},400);
    const[{data:client,error:ce},{data:vacancy,error:ve}]=await Promise.all([
      udb.from('clients').select('id,company_name,status,call_status').eq('id',b.client_id).eq('company_id',p.company_id).maybeSingle(),
      udb.from('client_external_vacancies').select('id,client_id,title,location,source_url,source_type,status,last_verified_at,expires_at').eq('id',b.vacancy_id).eq('company_id',p.company_id).eq('client_id',b.client_id).maybeSingle()
    ]);
    if(ce||ve)return json({error:'Evidence lookup failed.'},503);
    if(!client||!vacancy)return json({error:'Client or vacancy not found.'},404);
    let context;try{context=outreachContext(client,vacancy,b.tone)}catch{return json({error:'Current verified evidence and supported style required.'},409)}
    const now=Date.now();for(const [id,t] of outreachRecent)if(now-t>60000)outreachRecent.delete(id);
    if((outreachRecent.has(user.id)&&now-outreachRecent.get(user.id)!<10000)||outreachRecent.size>=1000)return json({error:'Draft generation temporarily throttled.'},429);
    outreachRecent.set(user.id,now);
    const prompt=outreachPrompt(context);
    const output=await ai(prompt.user,'intelligence_outreach',prompt.system);
    try{validateOutreach(output,context);if(/\bagnes\b|\bopenai\b|\bchatgpt\b|\bgpt-[\w.]+|\bclaude\b|\bgemini\b/i.test(output.body))throw Error('Provider disclosure');}catch{console.warn('recruitment-intelligence draft rejected by output validation');return json({error:'Draft did not pass validation.'},422)}
    return json({body:output.body,review_required:true,sent:false});
  }
  return json({error:'Unsupported action'},400);
 }catch(e){if(e instanceof AiProviderError)return json({error:e.message},e.status);return json({error:'Recruitment intelligence AI unavailable.'},503)}
});
