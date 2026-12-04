import {publicJobSlug} from './publicJobSlug.mjs';
export const sourcingChannels=['linkedin','indeed','facebook','cv_library','careerbuilder','monster','referral','community'];
const clean=(v,max)=>typeof v==='string'?v.trim().replace(/[\r\n\t]+/g,' ').slice(0,max):'';
export function sourcingState(job){
 if(job?.status==='published'&&job?.partner_sourcing_state!=='research_opportunity'&&['apply','register_interest'].includes(job?.application_mode))return 'public';
 if(job?.status==='draft'&&job?.partner_sourcing_state==='internal_sourcing_approved')return 'internal';
 return 'blocked';
}
export function sourcingPack(job,channel){
 if(sourcingState(job)!=='public'||!sourcingChannels.includes(channel))throw Error('A published, authorised vacancy and supported channel are required.');
 const title=clean(job.title,180),location=clean(job.location,120);
 if(!title||!job.id)throw Error('Vacancy information missing.');
 const url=new URL('https://vorlen.co.uk/careers/'+publicJobSlug(job));
 url.search=new URLSearchParams({utm_source:channel,utm_medium:'recruitment',utm_campaign:'talent-sourcing',utm_content:publicJobSlug(job)}).toString();
 const action=job.application_mode==='register_interest'?'Register your interest':'Apply';
 return {url:url.href,headline:title+(location?' — '+location:''),message:'Vorlen Recruitment | '+title+(location?' in '+location:'')+'\n\n'+action+' and review the vacancy details here: '+url.href+'\n\nPlease use the secure application page rather than posting CVs or personal details publicly.',action};
}
export function sourceReadiness(integrations){
 return (Array.isArray(integrations)?integrations:[]).filter(x=>x.category==='candidate_source').map(x=>({provider:x.provider,name:x.display_name||x.provider,status:x.status||'unknown'}));
}
