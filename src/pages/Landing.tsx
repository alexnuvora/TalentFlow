import VacancyReview from '../components/VacancyReview';
import {memo,startTransition,useEffect,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {ArrowRight,Check,ChevronDown,Users,BriefcaseBusiness,Search,Handshake,MapPin,Settings,Plus,Truck,ChartNoAxesCombined,Monitor,Factory,Zap,Coins,Layers,ShieldCheck,Upload,Bell,Menu,X,Mail,Linkedin,Facebook,Banknote} from 'lucide-react';
import {getHomepageJobs} from '../lib/homepageJobs';
import {publicJobSlug} from '../lib/publicJobSlug.mjs';
import {setSeo} from '../lib/seo';
import {homeMeta,homeFaqs,homeEmployerDetails,homeSchema} from '../lib/homeSeo.mjs';
import MarketingHeader from '../components/MarketingHeader';
import MarketingFooter from '../components/MarketingFooter';
import './vorlen-home-reference.css';
import './vorlen-home-leads.css';

const sectors=[
  {title:'Engineering',image:'engineering',Icon:Settings,to:'/sectors/engineering'},
  {title:"Children’s Residential Care",image:'healthcare',Icon:Plus,to:'/sectors/childrens-residential-care-recruitment'},
  {title:'Logistics',image:'logistics',Icon:Truck,to:'/sectors/transport-logistics-recruitment-cheshire'},
  {title:'Sales',image:'/images/vorlen-page-09.webp',Icon:ChartNoAxesCombined,to:'/sectors/sales-business-development'},
  {title:'Office Support',image:'office',Icon:Monitor,to:'/sectors/office-support'},
  {title:'Industrial',image:'industrial',Icon:Factory,to:'/sectors/industrial'}
];
const popular=['Engineering','HGV Drivers','Healthcare','Sales','Office Support'];
const benefits=[
  {Icon:Zap,title:'Focused Hiring',copy:'A targeted search and meaningful introductions.'},
  {Icon:Users,title:'Vetted Candidates',copy:'Relevant experience and suitability reviewed before introduction.'},
  {Icon:Coins,title:'Transparent Fees',copy:'15% standard permanent placement fee, subject to written terms.'},
  {Icon:Handshake,title:'Consultative Support',copy:'A dedicated team that understands your vacancy and goals.'}
];
const principles=[
  {Icon:Users,title:'UK-wide',copy:'Permanent recruitment'},
  {Icon:Zap,title:'Focused',copy:'Candidate search'},
  {Icon:Layers,title:'Specialist',copy:'Sector knowledge'},
  {Icon:ShieldCheck,title:'Reviewed',copy:'Candidate introductions'}
];
const iconProps={className:'vh-icon','aria-hidden':true as const};
export type PublicJob={id:string;title:string;location:string|null;employment_type:string|null;application_mode:string|null;salary_min:number|null;salary_max:number|null;minimum_remuneration_text:string|null;pay_text:string|null;pay_interval:string|null};
function pay(job:PublicJob){
  const amounts=[job.salary_min,job.salary_max].filter((v):v is number=>v!=null).map(v=>'£'+Number(v).toLocaleString('en-GB'));
  return job.minimum_remuneration_text||job.pay_text||(amounts.length?[...new Set(amounts)].join(' – ')+(job.pay_interval?' / '+job.pay_interval:''):'Pay details in role brief');
}
function searchUrl(q='',location='',type=''){
  const params=new URLSearchParams();
  if(q.trim())params.set('q',q.trim());
  if(location.trim())params.set('location',location.trim());
  if(type)params.set('type',type);
  return '/careers'+(params.size?'?'+params.toString():'')+'#opportunities';
}

const HomepageSpecialisms=memo(function HomepageSpecialisms(){return <><section className="vh-stats" aria-label="Vorlen recruitment principles"><div className="vh-wrap">{principles.map(({Icon,title,copy})=><div className="vh-stat" key={title}><Icon {...iconProps}/><div><strong>{title}</strong><span>{copy}</span></div></div>)}</div></section>
      <section className="vh-specialisms" id="specialisms"><div className="vh-wrap"><div className="vh-section-head"><div><div className="vh-eyebrow">Our Specialisms</div><h2>Talent Across Key Sectors</h2></div><Link className="vh-text-link" to="/employers">View all specialisms <ArrowRight {...iconProps}/></Link></div><div className="vh-sectors">{sectors.map(({title,image,Icon,to})=><Link key={title} className="vh-sector" to={to}><img src={title==='Sales'?'/images/home-optimized/sales-256.webp':image.startsWith('/')?image:'/images/home-reference/'+image+'.webp'} srcSet={title==='Sales'?'/images/home-optimized/sales-256.webp 256w, /images/home-optimized/sales-512.webp 512w, /images/home-optimized/sales-768.webp 768w':undefined} sizes={title==='Sales'?'(max-width: 600px) 46vw, (max-width: 850px) 31vw, 16vw':undefined} alt="" loading="lazy" fetchPriority="low" decoding="async"/><span><Icon {...iconProps}/><b>{title}</b><ArrowRight className="vh-icon vh-end" aria-hidden="true"/></span></Link>)}</div></div></section>
      <section className="vh-why"><div className="vh-wrap"><div className="vh-why-intro"><div className="vh-eyebrow">Why Vorlen</div><h2>A Recruitment Partner<br/>You Can Rely On</h2><p>A focused, personal recruitment service built around the needs of employers and candidates.</p></div>{benefits.map(({Icon,title,copy})=><div className="vh-feature" key={title}><Icon {...iconProps}/><h3>{title}</h3><p>{copy}</p></div>)}</div></section></>});

const HomepageEmployerContent=memo(function HomepageEmployerContent(){return <><section className="vh-difference" id="about"><img className="vh-team-photo" width={768} height={432} src="/images/home-optimized/team-480.webp" srcSet="/images/home-optimized/team-480.webp 480w, /images/home-optimized/team-768.webp 768w, /images/home-optimized/team-1200.webp 1200w, /images/vorlen-team-meeting.webp 1672w" sizes="(max-width: 850px) 100vw, 32vw" alt="Illustrative image of professionals collaborating in a workplace" loading="lazy" fetchPriority="low" decoding="async"/><div className="vh-difference-copy"><div className="vh-eyebrow">The Vorlen Difference</div><h2>A Recruitment Partner That Delivers</h2><p>We combine a people-first approach with a focused hiring process to support candidates and businesses across the UK.</p><Link className="vh-text-link vh-trust-link" to="/about">About Vorlen <ArrowRight {...iconProps}/></Link></div><ul>{['Access to published job opportunities','Focused sector knowledge','A personal, supportive recruitment experience','Long-term career and hiring partnerships'].map(item=><li key={item}><span><Check {...iconProps}/></span>{item}</li>)}</ul></section>
      <section className="vh-employer-information" aria-labelledby="home-employer-title"><div className="vh-wrap">
        <div className="vh-section-head"><div><div className="vh-eyebrow">How Vorlen works</div><h2 id="home-employer-title">Permanent recruitment for UK employers</h2></div><Link className="vh-text-link" to="/our-approach">Our recruitment approach <ArrowRight {...iconProps}/></Link></div>
        <p className="vh-process-intro">{homeEmployerDetails[0]}</p>
        <div className="vh-process-grid">
          {[{title:'Define the brief',Icon:BriefcaseBusiness,copy:homeEmployerDetails[1]},{title:'Search the market',Icon:Search,copy:homeEmployerDetails[2].split(' An introduction')[0]},{title:'Review and shortlist',Icon:Users,copy:'An introduction'+homeEmployerDetails[2].split(' An introduction')[1]},{title:'Make the hiring decision',Icon:ShieldCheck,copy:homeEmployerDetails[4]}].map(({title,Icon,copy},i)=><article key={title} className="vh-process-step"><div className="vh-step-top"><span>{String(i+1).padStart(2,'0')}</span><Icon {...iconProps}/></div><div className="vh-step-body"><h3>{title}</h3><p>{copy}</p></div></article>)}
        </div>
        <div className="vh-employer-note"><div><MapPin {...iconProps}/><h3>Manchester based. UK-wide recruitment.</h3><p>{homeEmployerDetails[3]}</p></div><div><Handshake {...iconProps}/><h3>Start with a conversation</h3><p>{homeEmployerDetails[5]}</p><Link className="vh-text-link" to="/contact?reason=employer">Discuss your vacancy <ArrowRight {...iconProps}/></Link></div></div>
        <section className="vh-home-faq" aria-labelledby="home-faq-title"><div className="vh-faq-heading"><div className="vh-eyebrow">Common questions</div><h2 id="home-faq-title">Frequently asked recruitment questions</h2><p>Clear answers for employers and candidates.</p></div><div className="vh-faq-grid">{homeFaqs.map(([q,a])=><details key={q}><summary>{q}<ChevronDown {...iconProps}/></summary><p>{a}</p></details>)}</div></section>
      </div></section>
      <section data-nav-theme="dark" className="vh-cta"><div className="vh-wrap"><div className="vh-cta-copy"><h2>Ready to Hire or Find Your Next Role?</h2><p>Whether you’re looking to grow your team or take the next step in your career, Vorlen is here to help.</p></div><div className="vh-cta-actions"><Link className="vh-btn vh-btn-lime" to="/contact?reason=employer">Hire Talent <ArrowRight {...iconProps}/></Link><Link className="vh-btn vh-btn-outline" to="/careers">Find Jobs <ArrowRight {...iconProps}/></Link></div></div></section></>});
export default function Landing({mobileHeroSrc,initialJobs}:{mobileHeroSrc?:string;initialJobs?:PublicJob[]}={}){
  const navigate=useNavigate();
  const [jobs,setJobs]=useState<PublicJob[]>(initialJobs||[]),[loading,setLoading]=useState(initialJobs===undefined),[error,setError]=useState(false),[query,setQuery]=useState(''),[place,setPlace]=useState(''),[type,setType]=useState('');
  useEffect(()=>{let active=true;const controller=new AbortController();const timer=window.setTimeout(()=>controller.abort(),8000);getHomepageJobs(controller.signal).then(({data,error})=>{if(active){startTransition(()=>{setJobs(previous=>{const next=(data||[]) as PublicJob[];return JSON.stringify(previous)===JSON.stringify(next)?previous:next});setError(!!error);setLoading(false)})}}).catch(()=>{if(active){setError(true);setLoading(false)}}).finally(()=>window.clearTimeout(timer));return()=>{active=false;window.clearTimeout(timer);controller.abort()}},[]);
  useEffect(()=>setSeo({title:homeMeta.title,description:homeMeta.description,path:'/',jsonLd:homeSchema()}),[]);
  const types=[...new Set(jobs.map(j=>j.employment_type).filter((t):t is string=>Boolean(t)))].sort();
  const featured=jobs.filter(j=>j.application_mode!=='register_interest').slice(0,3);
  return <div className="vorlen-home">
    <a className="vh-skip" href="#main">Skip to content</a><MarketingHeader/>
    <main id="main">
      <section data-nav-theme="dark" className="vh-hero hiring-hero" aria-labelledby="home-title"><div className="hiring-photo"><picture>{mobileHeroSrc&&<source data-inline-mobile-hero="true" media="(max-width: 850px)" srcSet={mobileHeroSrc}/>}<source media="(max-width: 850px)" srcSet="/images/home-optimized/hero-640.webp 640w, /images/home-optimized/hero-960.webp 960w, /images/home-optimized/hero-1280.webp 1280w, /images/vorlen-hero-colleague.webp 1774w" sizes="480px"/><img className="vh-hero-photo" width={960} height={480} src="/images/vorlen-hero-colleague.webp" srcSet="/images/home-optimized/hero-640.webp 640w, /images/home-optimized/hero-960.webp 960w, /images/home-optimized/hero-1280.webp 1280w, /images/vorlen-hero-colleague.webp 1774w" sizes="100vw" alt="" aria-hidden="true" fetchPriority="high" decoding="async"/></picture><div className="vh-wrap hiring-inner">
        <div className="vh-hero-copy"><div className="vh-eyebrow">UK Permanent Recruitment Specialists</div><h1 id="home-title">Struggling to find <span>the right people?</span></h1>
          <p>We source, screen and introduce candidates for permanent roles across the UK.</p>
          <p className="vh-hero-fee">15% standard placement fee. Agreed upfront.</p>
          <div className="vh-hero-actions"><a className="vh-btn vh-btn-lime" href="#review" onClick={e=>{
            const field=document.querySelector<HTMLInputElement>('#review input[name="role"]');
            if(field){e.preventDefault();field.focus({preventScroll:true});document.getElementById('review')?.scrollIntoView({block:'start'})}
          }}>Find candidates <ArrowRight {...iconProps}/></a><Link className="vh-btn vh-btn-outline" to="/tools/recruitment-fee-calculator">Calculate fees <ArrowRight {...iconProps}/></Link></div>
          <Link className="hiring-jobs" to="/careers">Browse live jobs</Link>
        </div></div></div>
        <div className="vh-wrap hiring-band"><VacancyReview/></div>
      </section>
      <section className="vh-wrap hiring-example" data-nav-theme="light" aria-labelledby="hiring-example-title">
        <div className="hiring-example-panel">
          <div className="vh-section-head hiring-example-head">
            <div><div className="vh-eyebrow">Candidate assessment</div><h2 id="hiring-example-title">What a candidate introduction looks like</h2></div>
            <Link className="vh-text-link hiring-example-link" to="/our-approach">How we assess candidates <ArrowRight {...iconProps}/></Link>
          </div>
          <div className="hiring-example-grid">
            <div className="hiring-example-role"><span className="hiring-example-label">Illustrative example</span><h3>Maintenance engineer</h3><p><MapPin {...iconProps}/> Rochdale · 6am start</p></div>
            <div className="hiring-example-detail"><h3><ShieldCheck {...iconProps}/> Screening notes</h3><p>Can reach the site for 6am. Diagnosed a recurring fault on a packing line.</p></div>
            <div className="hiring-example-detail"><h3><Search {...iconProps}/> Interview question</h3><p>Which faults did you fix yourself, and when did you need a controls engineer?</p></div>
          </div>
        </div>
      </section>
      <HomepageSpecialisms/>
      <div className="vh-wrap vl-jobs"><form className="vh-search-box" role="search" aria-label="Search published jobs" onSubmit={e=>{e.preventDefault();navigate(searchUrl(query,place,type))}}>
          <div className="vh-search-fields">
            <label className="vh-field"><Search {...iconProps}/><span className="vh-sr-only">Job title, keyword or skill</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Job title, keyword or skill"/></label>
            <label className="vh-field"><MapPin {...iconProps}/><span className="vh-sr-only">Town, city or location</span><input value={place} onChange={e=>setPlace(e.target.value)} placeholder="Town, city or location"/></label>
            <label className="vh-field"><BriefcaseBusiness {...iconProps}/><span className="vh-sr-only">Employment type</span><select value={type} onChange={e=>setType(e.target.value)}><option value="">All job types</option>{types.map(t=><option key={t} value={t}>{t.replaceAll('_',' ')}</option>)}</select><ChevronDown className="vh-icon vh-chev" aria-hidden="true"/></label>
            <button className="vh-btn vh-btn-lime" type="submit">Search Jobs <ArrowRight {...iconProps}/></button>
          </div>
          <div className="vh-search-lower"><strong>Popular searches:</strong>{popular.map(q=><Link key={q} className="vh-chip" to={searchUrl(q,place,type)}>{q}</Link>)}<div className="vh-quick-actions"><Link to="/careers"><Upload {...iconProps}/> Browse jobs & apply</Link><Link to="/candidates"><Bell {...iconProps}/> Candidate guide</Link></div></div>
        </form></div>
      <section className="vh-jobs" id="jobs"><div className="vh-wrap"><div className="vh-section-head"><div><div className="vh-eyebrow">Featured Jobs</div><h2>Latest Opportunities</h2></div><Link className="vh-text-link" to="/careers">View all jobs <ArrowRight {...iconProps}/></Link></div><div className="vh-job-grid" aria-live="polite">{loading?<p className="vh-empty">Loading current vacancies…</p>:error?<p className="vh-empty">Vacancies could not be loaded. <Link className="vh-text-link" to="/careers">Try the careers page</Link></p>:featured.length?featured.map(j=><Link key={j.id} className="vh-job-card" to={'/careers/'+encodeURIComponent(publicJobSlug(j))}><h3>{j.title}</h3><p className="vh-location"><MapPin {...iconProps}/>{j.location||'Location not specified'}</p><div className="vh-job-meta"><span><Banknote {...iconProps}/>{pay(j)}</span><span><BriefcaseBusiness {...iconProps}/>{j.employment_type?.replaceAll('_',' ')||'See role details'}</span></div><span className="vh-job-open" aria-hidden="true"><ArrowRight {...iconProps}/></span></Link>):<p className="vh-empty">No current vacancies to feature. <Link className="vh-text-link" to="/careers">Browse all opportunities</Link></p>}</div></div></section>
      <HomepageEmployerContent/>
      </main>
    <MarketingFooter/>
  </div>
}
