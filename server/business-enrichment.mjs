import {requireManager} from '../src/lib/intelligenceAuth.mjs';
import {businessDomain,companyProfile,publishedMailboxes} from '../src/lib/businessEnrichment.mjs';
import {namedHiringContacts,technicalVerification} from '../src/lib/namedHiringContacts.mjs';
import {boundedJson} from '../src/lib/automatedHiringDiscovery.mjs';
const SUPA=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://mzkaodoruhklzluikagy.supabase.co';
const ANON=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||'';
const CH=process.env.COMPANIES_HOUSE_API_KEY||'';
const HUNTER=process.env.HUNTER_API_KEY||'';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const reply=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store, private');res.end(JSON.stringify(body))};
const recent=new Map();
async function read(table,params,headers){const r=await fetch(SUPA+'/rest/v1/'+table+'?'+new URLSearchParams(params),{headers,signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('Database request failed');return r.json()}
export default async function handler(req,res){
 if(req.method!=='POST')return reply(res,405,{error:'Method not allowed'});
 if(!ANON)return reply(res,503,{error:'Authentication not configured.'});
 try{
  const auth=await requireManager(req,{url:SUPA,anon:ANON});
  if(auth.error)return reply(res,auth.status,{error:auth.error});
  const {user,profile,headers,token}=auth;
  let input;try{input=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return reply(res,400,{error:'Invalid JSON.'})}
  if(!uuid(input?.client_id)||!['company','mailboxes','hiring-contacts','verify-contact'].includes(input.action))return reply(res,400,{error:'Choose a client and enrichment type.'});
  const [client]=await read('clients',{id:'eq.'+input.client_id,company_id:'eq.'+profile.company_id,select:'id,company_name,website,status,call_status'},headers);
  if(!client)return reply(res,404,{error:'Client not found.'});
  if(['closed','paused'].includes(client.status)||['do_not_contact','do_not_call','not_interested','wrong_number'].includes(client.call_status))return reply(res,409,{error:'Excluded client.'});
  const domain=businessDomain(client.website);
  const named=['hiring-contacts','verify-contact'].includes(input.action);
  if(named&&(!HUNTER||process.env.VORLEN_NAMED_ENRICHMENT_APPROVED!=='true'||process.env.VORLEN_ENRICHMENT_APPROVED!=='true'))return reply(res,503,{error:'Named contact research requires separately approved provider use and server credentials.'});
  if(named&&(!domain||input.confirmed!==true||input.research_confirmed!==true))return reply(res,400,{error:'Confirm official company domain and lawful, necessary professional contact research.'});
  if(named&&input.action==='verify-contact'&&(typeof input.address!=='string'||input.address.length>254))return reply(res,400,{error:'Choose a published contact from the current lookup.'});
  if(input.action==='company'&&!CH)return reply(res,503,{error:'Companies House API key is not configured.'});
  if(input.action==='mailboxes'&&(!HUNTER||process.env.VORLEN_ENRICHMENT_APPROVED!=='true'))return reply(res,503,{error:'Mailbox enrichment requires an approved provider agreement and server-side credentials.'});
  if(input.action==='mailboxes'&&(!domain||input.confirmed!==true))return reply(res,400,{error:'Confirm the recorded official business domain before lookup.'});
  const number=typeof input.company_number==='string'?input.company_number.trim().toUpperCase():'';
  if(input.action==='company'&&!/^[A-Z0-9]{8}$/.test(number))return reply(res,400,{error:'Enter an eight-character company registration number.'});
  const now=Date.now();for(const [id,t] of recent)if(now-t>60000)recent.delete(id);
  if(recent.has(user.id)&&now-recent.get(user.id)<5000||recent.size>=1000)return reply(res,429,{error:'Lookup temporarily throttled.'});recent.set(user.id,now);
  if(input.action==='company'){
   const r=await fetch('https://api.company-information.service.gov.uk/company/'+number,{headers:{Authorization:'Basic '+Buffer.from(CH+':').toString('base64'),Accept:'application/json'},signal:AbortSignal.timeout(10000),redirect:'error'});
   if(!r.ok)return reply(res,r.status===404?404:r.status===429?429:502,{error:'Companies House lookup unavailable or company not found.'});
   const company=companyProfile(await r.json(),client.company_name,number);
   if(!company)return reply(res,502,{error:'Company record could not be matched to requested number.'});
   return reply(res,200,{company,stored:false});
  }
  if(named){
   const url=new URL('https://api.hunter.io/v2/domain-search');
   url.search=new URLSearchParams({domain,type:'personal',provenance:'found',limit:'10'}).toString();
   const r=await fetch(url,{headers:{Authorization:'Bearer '+HUNTER,Accept:'application/json'},signal:AbortSignal.timeout(12000),redirect:'error'});
   if(!r.ok)return reply(res,r.status===429?429:502,{error:'Contact research provider unavailable or quota reached.'});
   const contacts=namedHiringContacts(await boundedJson(r),domain);
   if(input.action==='hiring-contacts')return reply(res,200,{domain,contacts,stored:false,verified:false});
   // Re-fetch the approved source result, not a caller-supplied arbitrary address.
   const contact=contacts.find(c=>c.address===input.address.trim().toLowerCase());
   if(!contact)return reply(res,409,{error:'Contact is no longer in the current published results. Refresh research.'});
   const verify=new URL('https://api.hunter.io/v2/email-verifier');verify.search=new URLSearchParams({email:contact.address}).toString();
   const vr=await fetch(verify,{headers:{Authorization:'Bearer '+HUNTER,Accept:'application/json'},signal:AbortSignal.timeout(12000),redirect:'error'});
   if(!vr.ok)return reply(res,vr.status===429?429:502,{error:'Technical email verification unavailable or quota reached.'});
   const verification=technicalVerification(await boundedJson(vr),contact.address);
   if(!verification)return reply(res,502,{error:'Verification response identity mismatch.'});
   return reply(res,200,{address:contact.address,verification,stored:false,verified:false});
  }
  const url=new URL('https://api.hunter.io/v2/domain-search');
  url.search=new URLSearchParams({domain,type:'generic',provenance:'found',limit:'10'}).toString();
  const r=await fetch(url,{headers:{Authorization:'Bearer '+HUNTER,Accept:'application/json'},signal:AbortSignal.timeout(12000),redirect:'error'});
  if(!r.ok)return reply(res,r.status===429?429:502,{error:'Enrichment provider unavailable or quota reached.'});
  return reply(res,200,{domain,mailboxes:publishedMailboxes(await r.json(),domain),stored:false,verified:false});
 }catch{return reply(res,500,{error:'Enrichment lookup failed. No records were saved.'})}
}
