import {useEffect,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {ArrowRight,Check,ChevronDown,Users,BriefcaseBusiness,Search,Handshake,MapPin,Settings,Plus,Truck,ChartNoAxesCombined,Monitor,Factory,Zap,Coins,Layers,ShieldCheck,Upload,Bell,Menu,X,Mail,Linkedin,Facebook,Banknote} from 'lucide-react';
import {getPublicJobs} from '../lib/api';
import {publicJobSlug} from '../lib/publicJobSlug.mjs';
import {setSeo} from '../lib/seo';
import {homeMeta,homeFaqs,homeEmployerDetails,homeResourceLinks,homeSchema} from '../lib/homeSeo.mjs';
import {VorlenMark} from '../components/VorlenBrand';
import DirectoryVerificationBadge from '../components/DirectoryVerificationBadge';
import GooglePreferredSource from '../components/GooglePreferredSource';
import {CookieSettingsLink} from '../components/WebsitePrivacy';
import './vorlen-home-reference.css';

const sectors=[
  {title:'Engineering',image:'engineering',Icon:Settings,to:'/sectors/engineering'},
  {title:'Healthcare',image:'healthcare',Icon:Plus,to:'/sectors/childrens-residential-care-recruitment'},
  {title:'Logistics',image:'logistics',Icon:Truck,to:'/sectors/hgv-driver-recruitment'},
  {title:'Sales',image:'sales',Icon:ChartNoAxesCombined,to:'/sectors/sales-business-development'},
  {title:'Office Support',image:'office',Icon:Monitor,to:'/careers?q=office'},
  {title:'Industrial',image:'industrial',Icon:Factory,to:'/careers?q=industrial'}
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
  {Icon:Layers,title:'6',copy:'Featured sectors'},
  {Icon:ShieldCheck,title:'Reviewed',copy:'Candidate introductions'}
];
const iconProps={className:'vh-icon','aria-hidden':true as const};
type PublicJob={id:string;title:string;location:string|null;employment_type:string|null;application_mode:string|null;salary_min:number|null;salary_max:number|null;minimum_remuneration_text:string|null;pay_text:string|null;pay_interval:string|null};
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
function Brand(){return <Link className="vh-brand" to="/" aria-label="Vorlen home"><span className="vh-brand-mark"><VorlenMark/></span><span><strong>Vorlen</strong> Ltd</span></Link>}
function Header(){const [open,setOpen]=useState(false);useEffect(()=>{if(!open)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[open]);return <header className="vh-header"><div className="vh-wrap"><Brand/><nav id="home-navigation" className={'vh-nav'+(open?' vh-open':'')} aria-label="Primary navigation">
<Link className="vh-active" aria-current="page" to="/">Home</Link>
<details><summary>Employers <ChevronDown {...iconProps}/></summary><div className="vh-dropdown"><Link to="/employers">For employers</Link><Link to="/services/permanent-recruitment">Permanent recruitment</Link><Link to="/tools/recruitment-fee-calculator">Fee calculator</Link><Link to="/tools/recruitment-brief-template">Recruitment brief</Link></div></details>
<details><summary>Candidates <ChevronDown {...iconProps}/></summary><div className="vh-dropdown"><Link to="/candidates">Candidate guide</Link><Link to="/careers">Find jobs</Link><Link to="/candidate-terms">Candidate terms</Link></div></details>
<details><summary>Specialisms <ChevronDown {...iconProps}/></summary><div className="vh-dropdown">{sectors.map(s=><Link key={s.title} to={s.to}>{s.title}</Link>)}<Link to="/sectors/finance-accounting">Accounting & finance</Link><Link to="/sectors/technology">Technology</Link></div></details>
<Link to="/careers">Jobs</Link><Link to="/about">About</Link><Link to="/contact">Contact</Link><Link to="/login">Sign in</Link>
</nav><Link className="vh-btn vh-btn-lime" to="/contact">Get in Touch <ArrowRight {...iconProps}/></Link><button className="vh-menu-toggle" type="button" aria-label={open?'Close menu':'Open menu'} aria-expanded={open} aria-controls="home-navigation" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button></div></header>}
export default function Landing(){
  const navigate=useNavigate();
  const [jobs,setJobs]=useState<PublicJob[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(false),[query,setQuery]=useState(''),[place,setPlace]=useState(''),[type,setType]=useState('');
  useEffect(()=>{let active=true;getPublicJobs().then(({data,error})=>{if(active){setJobs((data||[]) as PublicJob[]);setError(!!error);setLoading(false)}}).catch(()=>{if(active){setError(true);setLoading(false)}});return()=>{active=false}},[]);
  useEffect(()=>setSeo({title:homeMeta.title,description:homeMeta.description,path:'/',jsonLd:homeSchema()}),[]);
  const types=[...new Set(jobs.map(j=>j.employment_type).filter((t):t is string=>Boolean(t)))].sort();
  const featured=jobs.filter(j=>j.application_mode!=='register_interest').slice(0,3);
  return <div className="vorlen-home">
    <a className="vh-skip" href="#main">Skip to content</a><Header/>
    <main id="main">
      <section className="vh-hero" aria-labelledby="home-title"><div className="vh-hero-photo" aria-hidden="true"/><div className="vh-wrap">
        <div className="vh-hero-copy"><div className="vh-eyebrow">UK Permanent Recruitment Specialists</div><h1 id="home-title">Find Your Next <span>Opportunity</span></h1><p>Browse the latest jobs, take the next step in your career and get expert support from a recruitment partner who puts people first.</p></div>
        <form className="vh-search-box" role="search" aria-label="Search published jobs" onSubmit={e=>{e.preventDefault();navigate(searchUrl(query,place,type))}}>
          <div className="vh-search-fields">
            <label className="vh-field"><Search {...iconProps}/><span className="vh-sr-only">Job title, keyword or skill</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Job title, keyword or skill"/></label>
            <label className="vh-field"><MapPin {...iconProps}/><span className="vh-sr-only">Town, city or postcode</span><input value={place} onChange={e=>setPlace(e.target.value)} placeholder="Town, city or postcode"/></label>
            <label className="vh-field"><BriefcaseBusiness {...iconProps}/><span className="vh-sr-only">Employment type</span><select value={type} onChange={e=>setType(e.target.value)}><option value="">All job types</option>{types.map(t=><option key={t} value={t}>{t.replaceAll('_',' ')}</option>)}</select><ChevronDown className="vh-icon vh-chev" aria-hidden="true"/></label>
            <button className="vh-btn vh-btn-lime" type="submit">Search Jobs <ArrowRight {...iconProps}/></button>
          </div>
          <div className="vh-search-lower"><strong>Popular searches:</strong>{popular.map(q=><Link key={q} className="vh-chip" to={searchUrl(q,place,type)}>{q}</Link>)}<div className="vh-quick-actions"><Link to="/careers"><Upload {...iconProps}/> Apply with CV</Link><Link to="/candidates"><Bell {...iconProps}/> Candidate guide</Link></div></div>
        </form>
        <aside className="vh-hire-card" aria-label="For employers"><Users {...iconProps}/><h2>Looking to hire?</h2><p>Get the right talent. We help UK employers find, assess and hire suitable permanent staff.</p><Link className="vh-btn vh-btn-green" to="/contact?reason=employer">Recruit with Vorlen <ArrowRight {...iconProps}/></Link></aside>
      </div></section>
      <section className="vh-stats" aria-label="Vorlen recruitment principles"><div className="vh-wrap">{principles.map(({Icon,title,copy})=><div className="vh-stat" key={title}><Icon {...iconProps}/><div><strong>{title}</strong><span>{copy}</span></div></div>)}</div></section>
      <section className="vh-specialisms" id="specialisms"><div className="vh-wrap"><div className="vh-section-head"><div><div className="vh-eyebrow">Our Specialisms</div><h2>Talent Across Key Sectors</h2></div><Link className="vh-text-link" to="/employers">View all specialisms <ArrowRight {...iconProps}/></Link></div><div className="vh-sectors">{sectors.map(({title,image,Icon,to})=><Link key={title} className="vh-sector" to={to}><img src={'/images/home-reference/'+image+'.webp'} alt="" loading="lazy" decoding="async"/><span><Icon {...iconProps}/><b>{title}</b><ArrowRight className="vh-icon vh-end" aria-hidden="true"/></span></Link>)}</div></div></section>
      <section className="vh-why"><div className="vh-wrap"><div className="vh-why-intro"><div className="vh-eyebrow">Why Vorlen</div><h2>A Recruitment Partner<br/>You Can Rely On</h2><p>A focused, personal recruitment service built around the needs of employers and candidates.</p></div>{benefits.map(({Icon,title,copy})=><div className="vh-feature" key={title}><Icon {...iconProps}/><h3>{title}</h3><p>{copy}</p></div>)}</div></section>
      <section className="vh-jobs" id="jobs"><div className="vh-wrap"><div className="vh-section-head"><div><div className="vh-eyebrow">Featured Jobs</div><h2>Latest Opportunities</h2></div><Link className="vh-text-link" to="/careers">View all jobs <ArrowRight {...iconProps}/></Link></div><div className="vh-job-grid" aria-live="polite">{loading?<p className="vh-empty">Loading current vacancies…</p>:error?<p className="vh-empty">Vacancies could not be loaded. <Link className="vh-text-link" to="/careers">Try the careers page</Link></p>:featured.length?featured.map(j=><article key={j.id} className="vh-job-card"><h3><Link to={'/careers/'+encodeURIComponent(publicJobSlug(j))}>{j.title}</Link></h3><p className="vh-location"><MapPin {...iconProps}/>{j.location||'Location not specified'}</p><div className="vh-job-meta"><span><Banknote {...iconProps}/>{pay(j)}</span><span><BriefcaseBusiness {...iconProps}/>{j.employment_type?.replaceAll('_',' ')||'See role details'}</span></div><Link className="vh-job-open" to={'/careers/'+encodeURIComponent(publicJobSlug(j))} aria-label={'View '+j.title}><ArrowRight {...iconProps}/></Link></article>):<p className="vh-empty">No current vacancies to feature. <Link className="vh-text-link" to="/careers">Browse all opportunities</Link></p>}</div></div></section>
      <section className="vh-difference" id="about"><img className="vh-team-photo" src="/images/home-reference/team.webp" alt="Illustrative photograph of professionals in an office" loading="lazy" decoding="async"/><div className="vh-difference-copy"><div className="vh-eyebrow">The Vorlen Difference</div><h2>A Recruitment Partner That Delivers</h2><p>We combine a people-first approach with a focused hiring process to support candidates and businesses across the UK.</p></div><ul>{['Access to published job opportunities','Focused sector knowledge','A personal, supportive recruitment experience','Long-term career and hiring partnerships'].map(item=><li key={item}><span><Check {...iconProps}/></span>{item}</li>)}</ul></section>
      <section className="vh-employer-information" aria-labelledby="home-employer-title"><div className="vh-wrap">
        <div className="vh-section-head"><div><div className="vh-eyebrow">How Vorlen works</div><h2 id="home-employer-title">Permanent recruitment for UK employers</h2></div><Link className="vh-text-link" to="/our-approach">Our recruitment approach <ArrowRight {...iconProps}/></Link></div>
        <p className="vh-process-intro">{homeEmployerDetails[0]}</p>
        <div className="vh-process-grid">
          {[{title:'Define the brief',Icon:BriefcaseBusiness,copy:homeEmployerDetails[1]},{title:'Search the market',Icon:Search,copy:homeEmployerDetails[2].split(' An introduction')[0]},{title:'Review and shortlist',Icon:Users,copy:'An introduction'+homeEmployerDetails[2].split(' An introduction')[1]},{title:'Make the hiring decision',Icon:ShieldCheck,copy:homeEmployerDetails[4]}].map(({title,Icon,copy},i)=><article key={title} className="vh-process-step"><div className="vh-step-top"><span>{String(i+1).padStart(2,'0')}</span><Icon {...iconProps}/></div><h3>{title}</h3><p>{copy}</p></article>)}
        </div>
        <div className="vh-employer-note"><div><MapPin {...iconProps}/><h3>Manchester based. UK-wide recruitment.</h3><p>{homeEmployerDetails[3]}</p></div><div><Handshake {...iconProps}/><h3>Start with a conversation</h3><p>{homeEmployerDetails[5]}</p><Link className="vh-text-link" to="/contact?reason=employer">Discuss your vacancy <ArrowRight {...iconProps}/></Link></div></div>
        <div className="vh-recruitment-resources"><div className="vh-resource-heading"><h2>Explore our recruitment services</h2><p>Practical advice and specialist support for your next hire.</p></div><nav aria-label="Explore Vorlen recruitment services and resources">{[
          {title:'Recruitment services',match:(to:string)=>to.startsWith('/services/')||['/employers','/our-approach'].includes(to)},
          {title:'Specialisms',match:(to:string)=>to.startsWith('/sectors/')},
          {title:'Employer guides & tools',match:(to:string)=>to.startsWith('/guides/')||to.startsWith('/tools/')},
          {title:'Locations & more',match:(to:string)=>!/^\/(services|sectors|guides|tools)\//.test(to)&&!['/employers','/our-approach'].includes(to)}
        ].map(group=><div className="vh-resource-group" key={group.title}><h3>{group.title}</h3>{homeResourceLinks.map(([to,label])=>group.match(to)?<Link key={to} to={to}>{label}<ArrowRight {...iconProps}/></Link>:null)}</div>)}</nav></div>
        <section className="vh-home-faq" aria-labelledby="home-faq-title"><div className="vh-faq-heading"><div className="vh-eyebrow">Common questions</div><h2 id="home-faq-title">Frequently asked recruitment questions</h2><p>Clear answers for employers and candidates.</p></div><div className="vh-faq-grid">{homeFaqs.map(([q,a])=><details key={q}><summary>{q}<ChevronDown {...iconProps}/></summary><p>{a}</p></details>)}</div></section>
      </div></section>
      <section className="vh-cta"><div className="vh-wrap"><div className="vh-cta-copy"><h2>Ready to Hire or Find Your Next Role?</h2><p>Whether you’re looking to grow your team or take the next step in your career, Vorlen is here to help.</p></div><div className="vh-cta-actions"><Link className="vh-btn vh-btn-lime" to="/contact?reason=employer">Hire Talent <ArrowRight {...iconProps}/></Link><Link className="vh-btn vh-btn-outline" to="/careers">Find Jobs <ArrowRight {...iconProps}/></Link></div></div></section>
    </main>
    <footer className="vh-footer"><div className="vh-wrap">
      <div className="vh-footer-brand"><Brand/><p>A UK recruitment agency connecting great talent with great businesses across key sectors.</p></div>
      <div className="vh-footer-contact"><h3>Get in Touch</h3><a href="mailto:contact@vorlen.co.uk"><Mail {...iconProps}/> contact@vorlen.co.uk</a><p><MapPin {...iconProps}/> Manchester, United Kingdom</p><Link to="/contact">Contact Vorlen</Link></div>
      <div className="vh-footer-links"><h3>Quick Links</h3><div><Link to="/">Home</Link><Link to="/employers">Employers</Link><Link to="/candidates">Candidates</Link><a href="#specialisms">Specialisms</a></div><div><Link to="/careers">Jobs</Link><Link to="/about">About Us</Link><Link to="/contact">Contact</Link><Link to="/partners">Partners</Link></div></div>
      <div className="vh-footer-social"><h3>Follow Us</h3><div className="vh-socials"><a href="https://www.linkedin.com/company/vorlen/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Linkedin size={15}/></a><a href="https://www.facebook.com/share/19pqmJPH3v/" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook size={15}/></a></div></div>
    </div><div className="vh-wrap vh-legal" style={{display:'block'}}><p>© {new Date().getFullYear()} Vorlen Ltd · Company No. 17387520 · Registered in England and Wales · Registered office: Piccadilly Business Centre, Unit C Aldow Enterprise Park, Blackett Street, Manchester, M12 6AE · ICO Ref: ZC275029</p><div className="vh-legal-links"><Link to="/privacy">Privacy policy</Link><Link to="/candidate-terms">Candidate terms</Link><Link to="/accessibility">Accessibility</Link><Link to="/privacy#cookies">Cookie policy</Link><CookieSettingsLink/><a href="https://find-and-update.company-information.service.gov.uk/company/17387520" target="_blank" rel="noopener noreferrer">Companies House</a><Link to="/tools/recruitment-fee-calculator">Recruitment fee calculator</Link><Link to="/tools/recruitment-brief-template">Recruitment brief</Link><Link to="/sectors/hgv-driver-recruitment">HGV driver recruitment</Link><Link to="/sectors/telesales-recruitment">Telesales recruitment</Link><Link to="/sectors/transport-logistics-recruitment-cheshire">Transport recruitment</Link></div><div className="vh-footer-extras"><DirectoryVerificationBadge/><GooglePreferredSource/></div></div></footer>
  </div>
}
