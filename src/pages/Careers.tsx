import {enquirySubmissionAllowed} from '../lib/publicEnquiry.mjs';
import './vorlen-public-refresh.css';
import MarketingFooter from '../components/MarketingFooter';
import {trackSiteEvent} from '../lib/siteAnalytics';
import MarketingHeader from '../components/MarketingHeader';
import {useEffect,useState} from 'react';
import {Link,useNavigate,useParams,useSearchParams} from 'react-router-dom';import {BriefcaseBusiness,MapPin,ArrowRight,CheckCircle2,CalendarDays,Clock3,Banknote,ShieldCheck,FileText,Check,LockKeyhole} from 'lucide-react';import {getPublicJob,getPublicJobs,submitApplication} from '../lib/api';import {Card,Button,SkeletonCards} from '../components/Ui';import {trackApplicationStart,trackJobView} from '../lib/tracking';import {setSeo} from '../lib/seo';import {publicJobSlug,publicJobLocation} from '../lib/publicJobSlug.mjs';import {publicPay,publicDetail,publicDuties,publicEmployment,jobMetaDescription} from '../lib/publicPay.mjs';import VorlenBrand from '../components/VorlenBrand';
const brand=<VorlenBrand to="/careers"/>
const clientName=(j:any)=>{const c=Array.isArray(j?.clients)?j.clients[0]:j?.clients;return c?.company_name||c?.name||''};
// Application questions are keyed by id. Some vacancies store questions without one, which made every question share the key "undefined" (typing in one filled in all). Fall back to a positional id; submit-application uses the same rule.
const qid=(q:any,index:number)=>String(q?.id??'q'+(index+1));
// Anonymous, consent-gated daily counts of the application funnel (production only, never from previews).
const funnel=(event:'application_details_completed'|'application_submit_attempted'|'application_submit_failed')=>{if(import.meta.env.PROD)trackSiteEvent(event)};
export function Careers(){const[jobs,setJobs]=useState<any[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('');useEffect(()=>{setSeo({title:'Open recruitment opportunities | Vorlen Careers',description:'Browse current opportunities published through Vorlen and apply online.',path:'/careers'});getPublicJobs().then(({data,error})=>{setJobs((data||[]).map((j:any)=>({...j,location:publicJobLocation(j.location)||null})));setError(error?.message||'');setLoading(false)})},[]);return <div className="customer-public"><div className="public"><MarketingHeader/><main><section className="hero"><span className="public-pill">OPEN OPPORTUNITIES</span><h1>Find the role that moves you forward.</h1><p>Explore current opportunities, understand the role before you apply and stay connected to the recruitment team handling it.</p></section><div className="public-trust"><span>Clear application process</span><span>Secure CV submission</span><span>Application updates</span></div><section className="public-jobs" aria-label="Open opportunities">{loading?<SkeletonCards count={3}/>:error?<Card className="empty"><h3>Opportunities could not be loaded</h3><p>Please try again shortly.</p></Card>:jobs.length?jobs.map(j=><Card key={j.id}><div className="card-head"><div><h2>{j.title}</h2><p>{j.application_mode==='register_interest'?'Talent pool opportunity':'Recruitment opportunity'}</p></div><span className="badge green">{j.employment_type?.replace('_',' ')}</span></div><p><MapPin size={14}/> {j.location||'Location flexible'}</p>{j.pay_text&&<p><strong>{j.pay_text}</strong></p>}<Link className="text-link" to={`/careers/${encodeURIComponent(publicJobSlug(j))}`}>View opportunity <ArrowRight size={14}/></Link></Card>):<Card className="empty"><BriefcaseBusiness size={28}/><h3>No opportunities are open right now</h3><p>Check back soon for newly published roles.</p></Card>}</section></main></div></div>}
export function JobPage({initialJob}:{initialJob?:any}={}){const previewBlocked=!enquirySubmissionAllowed(typeof window==='undefined'?'https://www.vorlen.co.uk':window.location.origin,import.meta.env.VITE_SUPABASE_URL,import.meta.env.DEV);const{slug}=useParams(),[search]=useSearchParams(),navigate=useNavigate(),[partnerRef]=useState(()=>search.get('partner_ref')||''),[job,setJob]=useState<any>(initialJob||null),[loading,setLoading]=useState(!initialJob),[loadError,setLoadError]=useState(''),[step,setStep]=useState(1),[error,setError]=useState(''),[result,setResult]=useState<any>(null),[submitting,setSubmitting]=useState(false),[form,setForm]=useState<any>({first_name:'',last_name:'',email:'',phone:'',location:'',linkedin_url:'',cover_note:'',consent:false,marketing_opt_in:false,terms_agreed:false,answers:{}}),[file,setFile]=useState<File|null>(null);useEffect(()=>{if(partnerRef&&typeof window!=='undefined'){const u=new URL(window.location.href);if(u.searchParams.has('partner_ref')){u.searchParams.delete('partner_ref');window.history.replaceState(window.history.state,'',u.pathname+(u.searchParams.toString()?'?'+u.searchParams.toString():'')+u.hash)}}},[partnerRef]);useEffect(()=>{let active=true;setLoading(true);setLoadError('');getPublicJob(decodeURIComponent(slug||'')).then(({data:rawJob,error})=>{if(!active)return;const data=rawJob?{...rawJob,location:publicJobLocation(rawJob.location)||null}:rawJob;setJob(data||null);setLoadError(error?.message||'');setLoading(false);if(!data&&!error){setSeo({title:'Opportunity no longer available | Vorlen Careers',description:'This opportunity is no longer available. Browse current permanent vacancies with Vorlen.',robots:'noindex,follow'});}if(data){const canonicalSlug=publicJobSlug(data);if(slug!==canonicalSlug)navigate(`/careers/${encodeURIComponent(canonicalSlug)}${search.toString()?'?'+search.toString():''}`,{replace:true});const schema:any=data.application_mode==='register_interest'?{'@context':'https://schema.org','@type':'WebPage',name:data.title,description:publicDetail(data.description)||data.title,url:`https://www.vorlen.co.uk/careers/${canonicalSlug}`}:{'@context':'https://schema.org','@type':'JobPosting',title:data.title,description:publicDetail(data.description)||data.title,datePosted:data.created_at,url:`https://www.vorlen.co.uk/careers/${canonicalSlug}`,directApply:true,identifier:{'@type':'PropertyValue',name:'Vorlen vacancy reference',value:canonicalSlug},hiringOrganization:{'@type':'Organization',name:'confidential'},employmentType:({permanent:'FULL_TIME',full_time:'FULL_TIME',part_time:'PART_TIME',contract:'CONTRACTOR',temporary:'TEMPORARY',internship:'INTERN'}[String(data.employment_type||'').toLowerCase()]||'FULL_TIME'),jobLocation:data.location&&!/^(uk|united kingdom|remote|nationwide|flexible|not specified)$/i.test(String(data.location).trim())?{'@type':'Place',address:{'@type':'PostalAddress',addressLocality:data.location,addressCountry:'GB'}}:undefined};if(data.application_mode!=='register_interest'&&(data.salary_min||data.salary_max))schema.baseSalary={'@type':'MonetaryAmount',currency:'GBP',value:{'@type':'QuantitativeValue',minValue:data.salary_min||undefined,maxValue:data.salary_max||undefined,unitText:'YEAR'}};setSeo({title:`${data.title} | Vorlen Careers`,description:jobMetaDescription(data),path:`/careers/${canonicalSlug}`,jsonLd:schema});trackJobView(data.id,{campaign_slug:search.get('campaign')||undefined,link_slug:(search.get('ref')||search.get('link'))||undefined,utm_source:search.get('utm_source')||undefined,utm_medium:search.get('utm_medium')||undefined,utm_campaign:search.get('utm_campaign')||undefined,utm_content:search.get('utm_content')||undefined})}});return()=>{active=false}},[slug,navigate,search]);function update(k:string,v:any){setForm((f:any)=>({...f,[k]:v}))}function answer(id:string,v:string){setForm((f:any)=>({...f,answers:{...f.answers,[id]:v}}))}
// Two steps: contact details, then everything else. A CV is optional so people can apply from a phone without one. The postal address and age record are collected afterwards through the secure candidate portal (the database still blocks any client introduction until they are complete).
function next(){if(previewBlocked)return;if(step===1&&(!form.first_name||!form.last_name||!form.email)){setError('Enter your name and email to continue.');return}setError('');if(step===1&&job){trackApplicationStart(job.id,{campaign_slug:search.get('campaign')||undefined,link_slug:(search.get('ref')||search.get('link'))||undefined});funnel('application_details_completed')}setStep(s=>Math.min(2,s+1))}async function submit(e:any){e.preventDefault();if(submitting||previewBlocked)return;setSubmitting(true);setError('');const questions=job.application_questions||[],missing=questions.find((q:any,i:number)=>q.required&&!String(form.answers?.[qid(q,i)]||'').trim());if(missing){setStep(2);setError(`Please answer: ${missing.label||missing.question||'required question'}`);setSubmitting(false);funnel('application_submit_failed');return}if(!form.consent||!form.terms_agreed){setError('Please confirm the privacy notice and work-seeker terms.');setSubmitting(false);funnel('application_submit_failed');return}const fd=new FormData();Object.entries(form).forEach(([k,v])=>{if(k==='answers'){const keyed:Record<string,string>={};questions.forEach((q:any,i:number)=>{const value=(v as any)?.[qid(q,i)];if(value!==undefined)keyed[qid(q,i)]=value});fd.append(k,JSON.stringify(keyed))}else fd.append(k,String(v))});fd.append('full_name',`${form.first_name} ${form.last_name}`.trim());fd.append('job_id',job.id);fd.append('campaign_id',search.get('campaign_id')||'');fd.append('campaign_slug',search.get('campaign')||'');fd.append('referral_slug',search.get('ref')||search.get('link')||'');fd.append('partner_ref',partnerRef);['utm_source','utm_medium','utm_campaign','utm_content'].forEach(k=>fd.append(k,search.get(k)||''));if(file){if(file.size>5*1024*1024){setError('CV must be 5MB or smaller.');setSubmitting(false);funnel('application_submit_failed');return}fd.append('resume_file',file)}funnel('application_submit_attempted');const{data,error}=await submitApplication(fd);setSubmitting(false);if(error){setError(error.message);funnel('application_submit_failed')}else if(data?.ok&&(data.application_id||data.received)){setResult(data);if(import.meta.env.PROD)trackSiteEvent(job.application_mode==='register_interest'?'interest_registered':'candidate_application')}else{setError('Application could not be confirmed. Please try again or contact Vorlen.');funnel('application_submit_failed')}}if(loading)return <div className="customer-public vs-job-state"><MarketingHeader/><main className="public vs-state"><SkeletonCards count={2}/></main><MarketingFooter/></div>;if(loadError)return <div className="customer-public vs-job-state"><MarketingHeader/><main className="public vs-state"><Card className="empty"><h1>We couldn't load this opportunity</h1><p>Please return to the opportunities page and try again.</p><Link to="/careers">Browse open opportunities</Link></Card></main><MarketingFooter/></div>;if(!job)return <div className="customer-public vs-job-state"><MarketingHeader/><main className="public vs-state"><Card className="empty"><h1>Opportunity not found</h1><Link to="/careers">Browse open opportunities</Link></Card></main><MarketingFooter/></div>;const questions=job.application_questions||[];const interest=job.application_mode==='register_interest';
const startLabel=job.start_date?new Date(job.start_date+'T00:00:00').toLocaleDateString('en-GB'):publicDetail(job.start_date_text);
const payLabel=publicPay({...job,commission_text:job.commission_text||job.pay_text})||'Package details available from Vorlen';
const progressLabels=['Your details','Finish & submit'];
return <div className="customer-public job-page-v2 vs-job">
  <div className="public job-public-wrap">
    <MarketingHeader/>

    <section className="job-hero-v2" data-nav-theme="dark">
      <div className="job-hero-copy">
        <div className="job-hero-kicker">
          <span className="public-pill">{interest?'REGISTER INTEREST':'OPEN ROLE'}</span>
          <span className="job-reference">Vorlen Careers</span>
        </div>
        <h1>{job.title}</h1>
        <p className="job-hero-summary">A confidential recruitment opportunity managed by Vorlen.</p>
        <div className="job-meta-chips" aria-label="Role summary">
          <span><MapPin size={15}/>{job.location||'Location flexible'}</span>
          <span><BriefcaseBusiness size={15}/>{publicEmployment(job)||'See role details'}</span>
          {startLabel&&<span><CalendarDays size={15}/>{startLabel}</span>}
          <span><Banknote size={15}/>{payLabel}</span>
        </div>
        <div className="job-agency-note">
          <ShieldCheck size={16}/>
          <span><strong>Managed by Vorlen</strong> · Permanent recruitment · Confidential client</span>
        </div>
      </div>
    </section>

    {!result&&!previewBlocked&&<a className="mobile-apply-cta" href="#apply">Apply for this opportunity <ArrowRight size={16}/></a>}
    <main className="job-layout-v2">
      <article className="job-content-v2">
        <section className="job-section job-about-section">
          <div className="job-section-heading">
            <span>01</span>
            <div><p>THE OPPORTUNITY</p><h2>About the role</h2></div>
          </div>
          <div className="job-description">{publicDetail(job.description)}</div>
        </section>

        {!interest&&<section className="job-section">
          <div className="job-section-heading">
            <span>02</span>
            <div><p>ROLE DETAILS</p><h2>Vacancy particulars</h2></div>
          </div>
          <div className="job-detail-grid">
            {startLabel&&<div className="job-detail-card"><CalendarDays size={18}/><small>Start</small><strong>{startLabel}</strong></div>}
            {publicDetail(job.duration_text)&&<div className="job-detail-card"><Clock3 size={18}/><small>Duration</small><strong>{publicDetail(job.duration_text)}</strong></div>}
            {publicDetail(job.work_days_hours)&&<div className="job-detail-card wide"><Clock3 size={18}/><small>Working pattern</small><strong>{publicDetail(job.work_days_hours)}</strong></div>}
            {publicDuties(job.duties).length>0&&<div className="job-detail-card wide"><FileText size={18}/><small>Duties</small>{publicDuties(job.duties).length===1?<strong>{publicDuties(job.duties)[0]}</strong>:<ul>{publicDuties(job.duties).map((d,i)=><li key={i}>{d}</li>)}</ul>}</div>}
            {(publicDetail(job.health_safety_risks)||publicDetail(job.health_safety_measures))&&<div className="job-detail-card wide"><ShieldCheck size={18}/><small>Health & safety</small>{publicDetail(job.health_safety_risks)&&<strong>{publicDetail(job.health_safety_risks)}</strong>}{publicDetail(job.health_safety_measures)&&<p>Controls: {publicDetail(job.health_safety_measures)}</p>}</div>}
            {publicDetail(job.required_qualifications)&&<div className="job-detail-card wide"><CheckCircle2 size={18}/><small>Qualifications & authorisations</small><strong>{publicDetail(job.required_qualifications)}</strong></div>}
            {publicDetail(job.expenses_text)&&<div className="job-detail-card"><Banknote size={18}/><small>Expenses</small><strong>{publicDetail(job.expenses_text)}</strong></div>}
            {publicDetail(job.pay_interval)&&<div className="job-detail-card"><Banknote size={18}/><small>Pay interval</small><strong>{publicDetail(job.pay_interval)}</strong></div>}
            <div className="job-detail-card wide highlight"><Banknote size={18}/><small>Minimum remuneration & benefits</small><strong>{payLabel}</strong></div>
            {publicDetail(job.notice_period)&&<div className="job-detail-card"><FileText size={18}/><small>Notice</small><strong>{publicDetail(job.notice_period)}</strong></div>}
          </div>
        </section>}

        {job.requirements?.length>0&&<section className="job-section">
          <div className="job-section-heading">
            <span>{interest?'02':'03'}</span>
            <div><p>CANDIDATE PROFILE</p><h2>What we're looking for</h2></div>
          </div>
          <ul className="job-requirements">{job.requirements.map((x:string)=><li key={x}><Check size={16}/><span>{x}</span></li>)}</ul>
        </section>}

        <section className="job-section job-process-note">
          <div><LockKeyhole size={20}/></div>
          <div><strong>Your application stays with Vorlen.</strong><p>We manage the recruitment process and only share candidate information with the client as part of the agreed recruitment process.</p></div>
        </section>
      </article>

      <aside id="apply" className="job-apply-column">
        <Card className="job-apply-card">
          {result?<div className="success job-success"><CheckCircle2 size={34}/><h2>{interest?'Interest registered':'Application received'}</h2><p>{interest?'Your details are in the talent pool for this opportunity.':'The Vorlen recruitment team has received your application.'}</p>{result.portal_url&&<><p>Next, add your postal address and age record so we can put you forward for roles. It only takes a minute.</p><a className="btn" href={result.portal_url}>Complete my record</a></>}</div>:
          <form className="conversion-form job-application-form" onSubmit={submit}>
            <div className="job-apply-intro">
              <span className="job-apply-eyebrow">{interest?'JOIN THE TALENT POOL':'APPLY WITH VORLEN'}</span>
              <h2>{interest?'Register your interest':'Apply for this role'}</h2>
              <p>{interest?'Share your details with our recruitment team.':'Two short steps. No CV needed to apply.'}</p>
            </div>
            {previewBlocked&&<div className="alert" role="note">Preview only. Applications and CV uploads are disabled here. Please do not enter personal details. <a href={'https://www.vorlen.co.uk/careers/'+encodeURIComponent(publicJobSlug(job))}>Apply on the live website</a>.</div>}
            <div className="application-progress application-progress-v2">{progressLabels.map((x,i)=><div className={step>=i+1?'active':''} key={x}><span>{step>i+1?<Check size={12}/>:i+1}</span><small>{x}</small></div>)}</div>
            {interest&&job.opportunity_notice&&<div className="alert">{job.opportunity_notice}</div>}

            {step===1&&<fieldset className="form-step" disabled={previewBlocked}>
              <div className="job-step-heading"><span>Step 1 of 2</span><h3>Your details</h3></div>
              <label>First name<input required autoComplete="given-name" value={form.first_name} onChange={e=>update('first_name',e.target.value)}/></label>
              <label>Last name<input required autoComplete="family-name" value={form.last_name} onChange={e=>update('last_name',e.target.value)}/></label>
              <label>Email<input required type="email" autoComplete="email" value={form.email} onChange={e=>update('email',e.target.value)}/></label>
              <label>Phone<input type="tel" autoComplete="tel" inputMode="tel" value={form.phone} onChange={e=>update('phone',e.target.value)}/></label>
              <label>Location<input autoComplete="address-level2" value={form.location} onChange={e=>update('location',e.target.value)}/></label>
            </fieldset>}

            {step===2&&<div className="form-step">
              <div className="job-step-heading"><span>Step 2 of 2</span><h3>Finish and submit</h3></div>
              <label>CV (optional)<input type="file" accept=".pdf,.doc,.docx" onChange={e=>setFile(e.target.files?.[0]||null)}/><span className="muted">PDF or Word document, up to 5MB. You can apply without one.</span></label>
              {questions.map((q:any,i:number)=>{const id=qid(q,i);return <label key={id}>{q.label||q.question}{q.type==='select'?<select required={q.required} value={form.answers[id]||''} onChange={e=>answer(id,e.target.value)}><option value="">Select…</option>{q.options?.map((o:string)=><option key={o}>{o}</option>)}</select>:<input required={q.required} value={form.answers[id]||''} onChange={e=>answer(id,e.target.value)}/>}</label>})}
              <label>LinkedIn profile (optional)<input type="url" value={form.linkedin_url} onChange={e=>update('linkedin_url',e.target.value)}/></label>
              <label>Note to recruiter (optional)<textarea rows={3} value={form.cover_note} onChange={e=>update('cover_note',e.target.value)} placeholder="Tell us anything useful about your experience or availability."/></label>
              <div className="review-box"><strong>{form.first_name} {form.last_name}</strong><span>{form.email}</span><span>{file?.name||'No CV attached'}</span></div>
              <label className="check"><input type="checkbox" checked={form.consent} onChange={e=>update('consent',e.target.checked)}/><span>I have read the <Link to="/privacy" target="_blank" rel="noreferrer">candidate privacy notice</Link>, including the section explaining AI-assisted screening, human review and my right to challenge an automated outcome.</span></label>
              <label className="check"><input type="checkbox" checked={form.terms_agreed} onChange={e=>update('terms_agreed',e.target.checked)}/><span>I agree to the <Link to="/candidate-terms" target="_blank" rel="noreferrer">Vorlen work-seeker terms</Link> for permanent recruitment services.</span></label>
              <label className="check"><input type="checkbox" checked={form.marketing_opt_in} onChange={e=>update('marketing_opt_in',e.target.checked)}/><span>Keep me informed about other relevant opportunities.</span></label>
            </div>}

            {error&&<div className="alert error" role="alert">{error}</div>}
            <div className="form-actions job-form-actions">
              {step>1&&<Button type="button" variant="ghost" onClick={()=>{setError('');setStep(s=>s-1)}}>Back</Button>}
              {step<2?<Button type="button" disabled={previewBlocked} onClick={next}>Continue <ArrowRight size={15}/></Button>:<Button type="submit" disabled={submitting||previewBlocked}>{submitting?'Submitting…':(interest?'Register interest':'Submit application')}</Button>}
            </div>
            <div className="job-form-trust"><LockKeyhole size={13}/><span>Secure application · handled by Vorlen</span></div>
          </form>}
        </Card>
      </aside>
    </main>
  </div>
  <MarketingFooter/>
</div>}
