import {enquirySubmissionAllowed,enquiryPreviewNotice,enquiryFailureMessage} from '../lib/publicEnquiry.mjs';
import {useEmployerJourney} from '../lib/employerJourney';
import {trackSiteEvent} from '../lib/siteAnalytics';
import {getPublicAttribution} from '../lib/publicAttribution.mjs';
import MarketingHeader from '../components/MarketingHeader';
import MarketingFooter from '../components/MarketingFooter';
import './vorlen-employers-reference.css';
import './vorlen-contact-reference.css';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {ArrowRight,BriefcaseBusiness,Network,Users,Mail,MapPin,CheckCircle2} from 'lucide-react';
import {setSeo} from '../lib/seo';
import {supabase} from '../lib/supabase';

const reasons=[
  {value:'employer',label:'Hiring talent',icon:BriefcaseBusiness},
  {value:'candidate',label:'Candidate enquiry',icon:Users},
  {value:'partner',label:'Recruitment partnership',icon:Network}
];

export default function Contact(){
  const location=useLocation();
  const inFlight=useRef(false);
  const previewBlocked=!enquirySubmissionAllowed(typeof window==='undefined'?'https://www.vorlen.co.uk':window.location.origin,import.meta.env.VITE_SUPABASE_URL,import.meta.env.DEV);
  const reasonFromSearch=()=>{const value=new URLSearchParams(location.search).get('reason');return value==='candidate'||value==='partner'?value:'employer'};
  const[name,setName]=useState(''),[email,setEmail]=useState(''),[company,setCompany]=useState(''),[reason,setReason]=useState(reasonFromSearch()),[message,setMessage]=useState(''),[sent,setSent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[reference,setReference]=useState(''),[website,setWebsite]=useState(''),[roleTitle,setRoleTitle]=useState('');
  useEffect(()=>setSeo({title:'Contact Vorlen | UK Permanent Recruitment',description:'Talk to Vorlen about a permanent vacancy, candidate query or recruitment partnership.',path:'/contact'}),[]);
  useEffect(()=>{setReason(reasonFromSearch())},[location.search]);
  const journey=useEmployerJourney(reason==='employer');
 async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(inFlight.current||sent||previewBlocked)return;setError('');
    if(name.trim().length<2||message.trim().length<15){setError('Please enter your name and at least 15 characters about your enquiry.');return}
    journey.attempt();inFlight.current=true;setBusy(true);
    try{const {data,error:e}=await supabase.functions.invoke('public-enquiry',{body:{name,email,company,reason,message,website,role_title:reason==='employer'?roleTitle:'',...getPublicAttribution(window.location.pathname,window.location.search,document.referrer,window.location.origin)}});if(e||!data?.ok||typeof data.reference!=='string'||!data.reference.trim())throw new Error(await enquiryFailureMessage(data,e));journey.done();setReference(data.reference);setSent(true);if(reason==='employer'&&import.meta.env.PROD){trackSiteEvent('employer_enquiry');window.dispatchEvent(new CustomEvent('vorlen:employer-enquiry-success',{detail:{reference:data.reference||'',source:'contact-form'}}));}}catch(e){journey.failed();setError(e instanceof Error?e.message:'Unable to submit enquiry.');}finally{inFlight.current=false;setBusy(false)}
  }

  return <div className="vorlen-home ve-page vc-page">
    <a className="vh-skip" href="#main">Skip to content</a><MarketingHeader/>
    <main id="main">
      <section className="vc-hero" data-nav-theme="dark" aria-labelledby="vc-title"><div className="ve-wrap">
        <p className="ve-eyebrow">Contact Vorlen</p><h1 id="vc-title">Let's talk about <span>what you need.</span></h1>
        <p>Hiring for a permanent role, asking about an application or exploring the Vorlen partner network? Tell us what you need and we'll route your enquiry to the right person.</p>
      </div></section>
      <section className="vc-main" data-nav-theme="light" aria-label="Contact details and enquiry form"><div className="ve-wrap vc-grid">
        <div className="vc-card">
          {sent?<div className="vc-success" role="status" aria-live="polite"><CheckCircle2 aria-hidden="true"/><h2>Thanks for getting in touch.</h2><p>We have received your message. Keep reference {reference.slice(0,8)} for follow-up. For urgent matters email <a href="mailto:contact@vorlen.co.uk">contact@vorlen.co.uk</a>.</p><Link className="ve-text-link" to="/">Back to Vorlen <ArrowRight className="ve-arrow" aria-hidden="true"/></Link></div>:<form className="vc-form" onSubmit={submit} onInput={journey.start} onInvalid={journey.invalid}>
            <h2>Send us an enquiry.</h2><p className="vc-hint" id="contact-required-hint">Fields marked * are required. Please give us at least 15 characters so we can understand your enquiry.</p>
            <fieldset><legend>What can we help with?</legend><div className="vc-reasons">{reasons.map(({value,label,icon:Icon})=><label className={reason===value?'vc-reason active':'vc-reason'} key={value}><input type="radio" name="reason" value={value} checked={reason===value} onChange={()=>setReason(value)}/><Icon aria-hidden="true"/><span>{label}</span></label>)}</div></fieldset>
            <div className="vc-fields"><label>Name *<input name="name" required minLength={2} maxLength={150} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label>Email *<input name="email" required type="email" maxLength={250} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className={reason==='employer'?'':'vc-full'}>Company (optional)<input name="company" maxLength={200} autoComplete="organization" value={company} onChange={e=>setCompany(e.target.value)}/></label>{reason==='employer'&&<label>Vacancy or role (optional)<input name="role_title" maxLength={180} value={roleTitle} onChange={e=>setRoleTitle(e.target.value)} placeholder="e.g. Electrical Design Engineer"/></label>}<label className="vc-full">Tell us what you need *<textarea name="message" required minLength={15} maxLength={5000} rows={4} value={message} onChange={e=>setMessage(e.target.value)} aria-describedby="contact-required-hint" placeholder="A short outline is enough to start."/></label></div>
            <label className="ve-honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label>
            {previewBlocked&&<p role="note" className="vc-hint">{enquiryPreviewNotice}</p>}{error&&<p role="alert" aria-live="assertive" className="ve-form-error">{error}</p>}<button className="ve-button ve-button-primary" type="submit" disabled={busy||previewBlocked}>{busy?'Sending enquiry…':previewBlocked?'Enquiries unavailable':'Send enquiry'} <ArrowRight className="ve-arrow" aria-hidden="true"/></button>
            <p className="vc-note">By contacting Vorlen you are providing information so we can respond to your enquiry. See our <Link to="/privacy">privacy notice</Link>.</p>
          </form>}
        </div>
        <aside className="vc-info"><p className="ve-eyebrow">Get in touch</p><h2>Speak to Vorlen.</h2><p>Choose the enquiry type that best matches what you need. A short outline is enough to start.</p>
          <div className="vc-info-row"><Mail aria-hidden="true"/><div><h3>Prefer email?</h3><a className="ve-text-link" href="mailto:contact@vorlen.co.uk">contact@vorlen.co.uk</a></div></div>
          <div className="vc-info-row"><MapPin aria-hidden="true"/><div><h3>Manchester based. UK-wide.</h3><p>Permanent recruitment for employers across the UK.</p></div></div>
          <div className="vc-related"><Link className="ve-text-link" to="/employers">Recruitment for employers <ArrowRight className="ve-arrow" aria-hidden="true"/></Link><Link className="ve-text-link" to="/careers">Browse current vacancies <ArrowRight className="ve-arrow" aria-hidden="true"/></Link><Link className="ve-text-link" to="/partners">Recruitment partnerships <ArrowRight className="ve-arrow" aria-hidden="true"/></Link></div>
        </aside>
      </div></section>
    </main><MarketingFooter/>
  </div>
}