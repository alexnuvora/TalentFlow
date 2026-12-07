// Preview and local development must never submit to production recruitment services.
const liveOrigins=new Set(['https://vorlen.co.uk','https://www.vorlen.co.uk']);
export function enquirySubmissionAllowed(origin,supabaseUrl,development=false){
 if(liveOrigins.has(origin))return !development;
 if(!development)return false;
 try{
  const site=new URL(origin),backend=new URL(supabaseUrl);
  const local=host=>['localhost','127.0.0.1','[::1]'].includes(host);
  return local(site.hostname)&&(local(backend.hostname)||backend.origin==='https://vorlen-test.invalid');
 }catch{return false}
}
export const enquiryPreviewNotice='Preview only. Enquiries are disabled on this website. No information is sent.';
export async function enquiryFailureMessage(data,error){
 const fallback='Unable to send your enquiry. Please try again or email contact@vorlen.co.uk.';
 let body=data;
 if(error?.context instanceof Response){
  try{body=await error.context.clone().json()}catch{return fallback}
 }
 return typeof body?.error==='string'&&body.error.trim()&&body.error.length<=300?body.error:fallback;
}
