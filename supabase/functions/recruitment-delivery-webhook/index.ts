import {deliveryWebhook} from './handler.mjs';
const url=Deno.env.get('SUPABASE_URL')||'';
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const company=Deno.env.get('VORLEN_DELIVERY_WEBHOOK_COMPANY_ID')||'';
const secret=Deno.env.get('VORLEN_DELIVERY_WEBHOOK_SECRET')||'';
async function rest(table:string,params:Record<string,string>,options:RequestInit={}){
 if(!url||!service)throw Error('Database unavailable.');
 const r=await fetch(url+'/rest/v1/'+table+'?'+new URLSearchParams(params),{...options,headers:{apikey:service,authorization:'Bearer '+service,'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error('Database request failed.');
 return r.json();
}
Deno.serve(deliveryWebhook({company,secret,rest}));
