import {publicJobLocation} from './publicJobSlug.mjs';
const fields='id,title,location,employment_type,application_mode,salary_min,salary_max,minimum_remuneration_text,pay_text:commission_text,pay_interval';
export async function getHomepageJobs(signal?:AbortSignal){
 const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_ANON_KEY;
 if(!url||!key)throw new Error('Vacancies unavailable');
 const query=new URLSearchParams({select:fields,status:'eq.published',order:'created_at.desc'});
 const response=await fetch(url.replace(/\/$/,'')+'/rest/v1/jobs?'+query,{headers:{apikey:key,Authorization:'Bearer '+key,'x-vorlen-public':'careers'},credentials:'omit',signal});
 if(!response.ok)throw new Error('Vacancies unavailable');
 const data=await response.json();if(!Array.isArray(data))throw new Error('Invalid vacancies response');
 return {data:data.map((job:any)=>({...job,location:publicJobLocation(job?.location)||null})),error:null};
}
