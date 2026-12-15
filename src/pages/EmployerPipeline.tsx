import {Link} from 'react-router-dom';
import {useEffect,useState} from 'react';
import {supabase} from '../lib/supabase';
import {Card} from '../components/Ui';

export type Employer={id:string;company_name:string;email:string|null;terms_accepted_at:string|null;status:string};
type Advert={id:string;client_id:string;title:string;location:string|null;source_url:string;last_verified_at:string;expires_at:string|null};
const campaigns=[
 ['Engineering','/sectors/engineering','Two people can have the same CAD skills and different levels of responsibility. Does your advert say who signs off a design change? Send us the role and location for a free vacancy review.'],
 ['Logistics','/sectors/hgv-driver-recruitment','A 6am start can rule out an otherwise strong applicant. Put the depot, start window and guaranteed hours in the first three lines. We can review your driver vacancy by email.'],
 ['Small business','/services/recruitment-for-smes','Hiring your first administrator? Start with the task you most need to hand over. Tell us the job title and location and we’ll suggest what to check at interview.'],
 ['Care','/sectors/childrens-residential-care-recruitment','What does taking the lead on a shift involve in your home? Spell out the handover, overnight support and sleep-in payments. Ask Vorlen to review your vacancy.']
];
export default function EmployerPipeline({clients}:{clients:Employer[]}){
 const [ads,setAds]=useState<Advert[]>([]),[failed,setFailed]=useState(false),[channel,setChannel]=useState('linkedin'),[copied,setCopied]=useState('');
 useEffect(()=>{
  void supabase.from('client_external_vacancies').select('id,client_id,title,location,source_url,last_verified_at,expires_at').eq('status','verified').order('last_verified_at',{ascending:false}).limit(500).then(({data,error})=>{setFailed(!!error);setAds(data||[])});
 },[]);
 const byId=new Map(clients.filter(c=>c.status==='prospect'&&!/internal workflow test|test only/i.test(c.company_name)).map(c=>[c.id,c]));
 const leads=ads.filter(a=>byId.has(a.client_id)&&/^https:\/\//i.test(a.source_url)&&!a.source_url.includes('.invalid/'));
 const normal=(a:Advert)=>a.client_id+'|'+a.title.toLowerCase().trim()+'|'+(a.location||'').toLowerCase().trim();
 const fresh=(a:Advert)=>Date.parse(a.last_verified_at)>Date.now()-7*86400000&&!!a.expires_at&&Date.parse(a.expires_at)>Date.now();
 return <Card><details><summary style={{cursor:'pointer'}}>Employer research and campaign drafts</summary>
  <h3>Vacancies to check</h3><p>Only prospect records are shown. A repeated title is a research signal. Confirm the opening on the employer’s site and check agency terms and contact permissions in the CRM before approaching anyone.</p>
  {failed?<p role="alert">Vacancy research unavailable.</p>:<p>{leads.filter(fresh).length} recently verified · {leads.filter(a=>!fresh(a)).length} need rechecking</p>}
  <div style={{maxHeight:310,overflow:'auto'}}>{leads.sort((a,b)=>Number(fresh(b))-Number(fresh(a))).map(a=><p key={a.id}>
   <Link to={'/dashboard/clients/'+a.client_id}>{byId.get(a.client_id)?.company_name}</Link> · {a.title} {a.location} · {fresh(a)?'Recently checked':'Recheck'} · {a.last_verified_at?.slice(0,10)}
   {leads.some(b=>normal(a)===normal(b)&&b.source_url!==a.source_url)?' · Possible repeat listing ': ' '}
   <a href={a.source_url} target="_blank" rel="noopener noreferrer">Check advert ↗</a>
  </p>)}</div>
  <h3>Campaign drafts</h3><label>Channel <select value={channel} onChange={e=>{setChannel(e.target.value);setCopied('')}}>{['linkedin','facebook','partner'].map(c=><option key={c}>{c}</option>)}</select></label>
  {campaigns.map(([label,path,copy])=>{
   const url='https://www.vorlen.co.uk'+path+'?utm_source='+channel+'&utm_campaign=review-'+path.split('/').pop();
   return <div key={path}><h4>{label}</h4><p>{copy}</p><p style={{overflowWrap:'anywhere'}}>{url}</p><button className="btn ghost" onClick={async()=>{try{await navigator.clipboard.writeText(copy+'\n\n'+url);setCopied(path)}catch{setCopied('manual')}}}>{copied===path?'Copied':'Copy draft and link'}</button></div>
  })}
  <details><summary>Referral and directory materials</summary>
   <h4>Introduction for business networks</h4>
   <p>Do any of your members have a permanent vacancy that keeps coming back? Vorlen offers a free review by email. Please share this link so the employer can send us the role and location directly. There’s no need to forward anyone’s contact details.</p>
   <p style={{overflowWrap:'anywhere'}}>https://www.vorlen.co.uk/employers?utm_source=partner&amp;utm_campaign=network-review#review</p>
   <h4>Business directory profile</h4>
   <p>Vorlen Ltd (17387520) is a Manchester-based permanent recruitment agency supporting UK employers. We review candidates against the agreed brief and explain the evidence behind each introduction. Enquiries by email at contact@vorlen.co.uk or online at https://www.vorlen.co.uk/employers.</p>
   <p>Offer the advertised pay comparison to relevant local business groups as a resource. Record the directory URL and check the published details before counting a referral.</p>
   <h4>Search campaign draft</h4>
   <p>Engineering recruitment in Greater Manchester. Exact searches to test include “engineering recruitment agency Manchester” and “hire electrical design engineer”. Exclude jobseeker terms such as “jobs near me”, “CV template” and “apply online”.</p>
   <p>Hire Engineers in Manchester · Get a Free Vacancy Review · 15% Standard Placement Fee</p>
   <p>Tell us the role and location. Get practical feedback by email before starting a search.</p>
   <p style={{overflowWrap:'anywhere'}}>https://www.vorlen.co.uk/sectors/engineering?utm_source=google&amp;utm_medium=cpc&amp;utm_campaign=engineering-review</p>
   <p>Draft only. No budget or live campaign.</p>
  </details>
  {copied==='manual' &&<p role="status">Select the draft and link above to copy manually.</p>}
 </details></Card>
}
