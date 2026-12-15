import {useEffect,useState,useRef,type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';
import {enquirySubmissionAllowed,enquiryPreviewNotice,enquiryFailureMessage} from '../lib/publicEnquiry.mjs';
import {getPublicAttribution} from '../lib/publicAttribution.mjs';
import {trackSiteEvent} from '../lib/siteAnalytics';
import {useEmployerJourney} from '../lib/employerJourney';
import './vacancy-review.css';

export default function VacancyReview(){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[receipt,setReceipt]=useState('');
 const lock=useRef(false);
 const journey=useEmployerJourney();
 const [mounted,setMounted]=useState(false);
 useEffect(()=>setMounted(true),[]);
 const blocked=!mounted||!enquirySubmissionAllowed(typeof window==='undefined'?'https://www.vorlen.co.uk':window.location.origin,import.meta.env.VITE_SUPABASE_URL,import.meta.env.DEV);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(blocked||lock.current||receipt)return;
  const fields=new FormData(e.currentTarget);
  const field=(k:string)=>String(fields.get(k)||'').trim();
  const name=field('name'),email=field('email'),role=field('role'),place=field('place');
  if([name,role,place].some(v=>v.length<2)){setError('Please enter your name, job title and workplace or remote arrangement.');return}
  lock.current=true;setBusy(true);setError('');journey.attempt();
  try{
   const {supabase}=await import('../lib/supabase');
   const {data,error:failure}=await supabase.functions.invoke('public-enquiry',{body:{
    name,email,role_title:role,reason:'employer',website:field('website'),
    message:'Vacancy review requested for '+role+' in '+place+'. Please reply by email.',
    ...getPublicAttribution(window.location.pathname,window.location.search,document.referrer,window.location.origin)
   }});
   if(failure||typeof data?.reference!=='string'||!data.reference.trim()||!data.ok)throw new Error(await enquiryFailureMessage(data,failure));
   journey.done();setReceipt(data.reference);
   if(import.meta.env.PROD){
    trackSiteEvent('employer_enquiry');
    window.dispatchEvent(new CustomEvent('vorlen:employer-enquiry-success',{detail:{reference:data.reference,source:'vacancy-review'}}));
   }
  }catch(e){journey.failed();setError(e instanceof Error?e.message:'Please try again or email contact@vorlen.co.uk.')}
  finally{lock.current=false;setBusy(false)}
 }
 return <section className="vl-review" data-nav-theme="dark" id="review" aria-labelledby="review-title">
  <h2 id="review-title">{receipt?'Request received':'Free vacancy review'}</h2>
  {receipt?<p role="status">We’ll reply by email about your role. Your reference is {receipt.slice(0,8)}.</p>:<>
  <p>We’ll email you what to clarify in your advert and which skills to check first. No obligation to recruit with us.</p>
  <form onSubmit={submit} onInput={journey.start} onInvalid={journey.invalid} aria-label="Request a vacancy review">
   <label>Job title<input name="role" placeholder="Maintenance engineer" required minLength={2} maxLength={140}/></label>
   <label>Location<input name="place" placeholder="Town or remote" required minLength={2} maxLength={120}/></label>
   <label>Your name<input name="name" autoComplete="name" required minLength={2} maxLength={120}/></label>
   <label>Work email<input name="email" autoComplete="email" type="email" required maxLength={250}/></label>
   <input name="website" hidden tabIndex={-1} autoComplete="off"/>
   {mounted&&blocked&&<small>{enquiryPreviewNotice}</small>}
   {error&&<small role="alert">{error}</small>}
   <button type="submit" disabled={busy||blocked}>{busy?'Sending…':'Request my review'} <ArrowRight size={18} aria-hidden="true"/></button>
   <small>All fields required. <Link to="/privacy">Privacy notice</Link></small>
  </form></>}
 </section>
}
