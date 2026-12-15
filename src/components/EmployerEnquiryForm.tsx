import {enquirySubmissionAllowed,enquiryPreviewNotice,enquiryFailureMessage} from '../lib/publicEnquiry.mjs';
import {useRef,useState,type FormEvent} from 'react';
import {ArrowRight,CheckCircle2} from 'lucide-react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {useEmployerJourney} from '../lib/employerJourney';
import {trackSiteEvent} from '../lib/siteAnalytics';
import {getPublicAttribution} from '../lib/publicAttribution.mjs';

export default function EmployerEnquiryForm(){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[reference,setReference]=useState('');
 const inFlight=useRef(false);
 const previewBlocked=!enquirySubmissionAllowed(typeof window==='undefined'?'https://www.vorlen.co.uk':window.location.origin,import.meta.env.VITE_SUPABASE_URL,import.meta.env.DEV);
 const journey=useEmployerJourney();
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(inFlight.current||previewBlocked||reference)return;
  const fields=new FormData(event.currentTarget);
  const value=(key:string)=>String(fields.get(key)||'').trim();
  const name=value('name'),email=value('email'),message=value('message');
  if(name.length<2||message.length<15){setError('Please enter your name and at least 15 characters about the vacancy.');return}
  journey.attempt();inFlight.current=true;setBusy(true);setError('');
  try{
   const {data,error:failure}=await supabase.functions.invoke('public-enquiry',{body:{name,email,company:value('company'),role_title:value('role_title'),reason:'employer',message,website:value('website'),...getPublicAttribution(window.location.pathname,window.location.search,document.referrer,window.location.origin)}});
   if(failure||!data?.ok||typeof data.reference!=='string'||!data.reference.trim())throw new Error(await enquiryFailureMessage(data,failure));
   journey.done();setReference(String(data.reference));
   if(import.meta.env.PROD){trackSiteEvent('employer_enquiry');
   window.dispatchEvent(new CustomEvent('vorlen:employer-enquiry-success',{detail:{reference:data.reference,source:'employers-form'}}));}
  }catch(e){journey.failed();setError(e instanceof Error?e.message:'Unable to send your enquiry. Please try again.')}
  finally{inFlight.current=false;setBusy(false)}
 }
 return <section className="ve-enquiry ve-section" id="vacancy-enquiry" data-nav-theme="light" aria-labelledby="ve-enquiry-title"><div className="ve-wrap ve-enquiry-grid">
  <div className="ve-enquiry-intro"><p className="ve-eyebrow">Tell us what you need</p><h2 id="ve-enquiry-title">Let's discuss your vacancy.</h2><p>Share the role, salary range, location and essential experience. We'll discuss whether we can help and agree the search and commercial terms before work starts.</p><p className="ve-enquiry-direct">Prefer email? <a href="mailto:contact@vorlen.co.uk">contact@vorlen.co.uk</a></p><Link className="ve-text-link" to="/contact?reason=employer">Other ways to contact us <ArrowRight className="ve-arrow" aria-hidden="true"/></Link></div>
  {reference?<div className="ve-enquiry-confirm" role="status"><CheckCircle2 aria-hidden="true"/><h3>Thank you for your enquiry.</h3><p>We've received your vacancy details. Your reference is <strong>{reference.slice(0,8)}</strong>.</p></div>:<form className="ve-enquiry-form" onSubmit={submit} onInput={journey.start} onInvalid={journey.invalid} aria-describedby="ve-enquiry-note">
   <p className="ve-form-hint">Fields marked * are required.</p>
   <div className="ve-form-fields">
    <label>Your name *<input name="name" required minLength={2} maxLength={150} autoComplete="name"/></label>
    <label>Work email *<input name="email" required type="email" maxLength={250} autoComplete="email"/></label>
    <label>Company (optional)<input name="company" maxLength={200} autoComplete="organization"/></label>
    <label>Vacancy / job title (optional)<input name="role_title" maxLength={180} placeholder="e.g. Design Engineer"/></label>
    <label className="ve-form-full">Tell us about the vacancy *<textarea name="message" required minLength={15} maxLength={5000} rows={3} placeholder="Location, salary and the experience you need"/></label>
   </div>
   <div className="ve-honeypot" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
   {previewBlocked&&<p role="note" className="ve-form-hint">{enquiryPreviewNotice}</p>}
   {error&&<p className="ve-form-error" role="alert">{error}</p>}
   <button className="ve-button ve-button-primary" type="submit" disabled={busy||previewBlocked}>{busy?'Sending enquiry…':previewBlocked?'Enquiries unavailable':'Send vacancy enquiry'} <ArrowRight className="ve-arrow" aria-hidden="true"/></button>
   <p className="ve-form-note" id="ve-enquiry-note">We use your details to respond to your enquiry. See our <Link to="/privacy">privacy notice</Link>.</p>
  </form>}
 </div></section>
}
