import {useEffect,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {ArrowRight,Check,ChevronDown,Users,BriefcaseBusiness,Search,Handshake,MapPin,Settings,Plus,Truck,ChartNoAxesCombined,Monitor,Factory,Zap,Coins,Layers,ShieldCheck,Upload,Bell,Menu,X,Mail,Linkedin,Facebook,Banknote} from 'lucide-react';
import {getPublicJobs} from '../lib/api';
import {publicJobSlug} from '../lib/publicJobSlug.mjs';
import {orgSchema,setSeo} from '../lib/seo';
import {VorlenMark} from '../components/VorlenBrand';
import DirectoryVerificationBadge from '../components/DirectoryVerificationBadge';
import GooglePreferredSource from '../components/GooglePreferredSource';
import {CookieSettingsLink} from '../components/WebsitePrivacy';
import './vorlen-home-reference.css';

const faqs=[
  ['What does Vorlen do?','We help UK businesses recruit permanent staff. Tell us about the vacancy and we will discuss the search, review suitable candidates and help arrange interviews.'],
  ['How does Vorlen assess candidates?','A recruiter looks at each person’s relevant experience and suitability for the role before recommending them to an employer.'],
  ['Where does Vorlen recruit?','Vorlen supports permanent recruitment for employers across the United Kingdom.'],
  ['Can candidates apply directly?','Yes. Candidates can browse published opportunities through Vorlen Careers and apply securely online.'],
  ['Does Vorlen work with recruitment partners?','Yes. Vorlen operates a selective partner network subject to formal terms, onboarding and approval.'],
  ['What happens after I enquire?','We will read through the details, get in touch to understand what you need and explain how we could help.']
];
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
const iconProps={className:'icon','aria-hidden':true as const};
type PublicJob=NonNullable<Awaited<ReturnType<typeof getPublicJobs>>['data']>[number];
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
function Brand(){return <Link className="brand" to="/" aria-label="Vorlen home"><span className="brand-mark"><VorlenMark/></span><span><strong>Vorlen</strong> Ltd</span></Link>}
function Header(){const [open,setOpen]=useState(false);useEffect(()=>{if(!open)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[open]);return <header className="header"><div className="wrap"><Brand/><nav id="home-navigation" className={'nav'+(open?' open':'')} aria-label="Primary navigation">
<Link className="active" aria-current="page" to="/">Home</Link>
<details><summary>Employers <ChevronDown {...iconProps}/></summary><div className="dropdown"><Link to="/employers">For employers</Link><Link to="/services/permanent-recruitment">Permanent recruitment</Link><Link to="/tools/recruitment-fee-calculator">Fee calculator</Link><Link to="/tools/recruitment-brief-template">Recruitment brief</Link></div></details>
<details><summary>Candidates <ChevronDown {...iconProps}/></summary><div className="dropdown"><Link to="/candidates">Candidate guide</Link><Link to="/careers">Find jobs</Link><Link to="/candidate-terms">Candidate terms</Link></div></details>
<details><summary>Specialisms <ChevronDown {...iconProps}/></summary><div className="dropdown">{sectors.map(s=><Link key={s.title} to={s.to}>{s.title}</Link>)}<Link to="/sectors/finance-accounting">Accounting & finance</Link><Link to="/sectors/technology">Technology</Link></div></details>
<Link to="/careers">Jobs</Link><Link to="/about">About</Link><Link to="/contact">Contact</Link><Link to="/login">Sign in</Link>
</nav><Link className="btn btn-lime" to="/contact">Get in Touch <ArrowRight {...iconProps}/></Link><button className="menu-toggle" type="button" aria-label={open?'Close menu':'Open menu'} aria-expanded={open} aria-controls="home-navigation" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button></div></header>}
export default function Landing(){
  const navigate=useNavigate();
  const [jobs,setJobs]=useState<PublicJob[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(false),[query,setQuery]=useState(''),[place,setPlace]=useState(''),[type,setType]=useState('');
  useEffect(()=>{let active=true;getPublicJobs().then(({data,error})=>{if(active){setJobs(data||[]);setError(!!error);setLoading(false)}}).catch(()=>{if(active){setError(true);setLoading(false)}});return()=>{active=false}},[]);
  useEffect(()=>setSeo({
    title:'Vorlen | UK Permanent Recruitment Agency',
    description:'Vorlen helps UK businesses recruit permanent staff. We find suitable candidates, review their experience and help employers through the hiring process.',
    path:'/',
    jsonLd:[
      orgSchema(),
      {'@context':'https://schema.org','@type':'Service','@id':'https://www.vorlen.co.uk/#permanent-recruitment',name:'Permanent recruitment services',provider:{'@id':'https://www.vorlen.co.uk/#organization'},areaServed:{'@type':'Country',name:'United Kingdom'},serviceType:'Permanent recruitment',description:'Employer-led permanent recruitment covering vacancy briefing, candidate sourcing, assessment, introduction, interview coordination and placement support.'},
      {'@context':'https://schema.org','@type':'FAQPage',mainEntity:faqs.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}
    ]
  }),[]);
  const types=[...new Set(jobs.map(j=>j.employment_type).filter(Boolean))].sort();
  const featured=jobs.filter(j=>j.application_mode!=='register_interest').slice(0,3);
  return <div className="vorlen-home">
    <a className="skip" href="#main">Skip to content</a><Header/>
    <main id="main">
      <section className="hero" aria-labelledby="home-title"><div className="hero-photo" aria-hidden="true"/><div className="wrap">
        <div className="hero-copy"><div className="eyebrow">UK Recruitment Specialists</div><h1 id="home-title">Find Your Next <span>Opportunity</span></h1><p>Browse the latest jobs, take the next step in your career and get expert support from a recruitment partner who puts people first.</p></div>
        <form className="search-box" role="search" aria-label="Search published jobs" onSubmit={e=>{e.preventDefault();navigate(searchUrl(query,place,type))}}>
          <div className="search-fields">
            <label className="field"><Search {...iconProps}/><span className="sr-only">Job title, keyword or skill</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Job title, keyword or skill"/></label>
            <label className="field"><MapPin {...iconProps}/><span className="sr-only">Town, city or postcode</span><input value={place} onChange={e=>setPlace(e.target.value)} placeholder="Town, city or postcode"/></label>
            <label className="field"><BriefcaseBusiness {...iconProps}/><span className="sr-only">Employment type</span><select value={type} onChange={e=>setType(e.target.value)}><option value="">All job types</option>{types.map(t=><option key={t} value={t}>{t.replaceAll('_',' ')}</option>)}</select><ChevronDown className="icon chev" aria-hidden="true"/></label>
            <button className="btn btn-lime" type="submit">Search Jobs <ArrowRight {...iconProps}/></button>
          </div>
          <div className="search-lower"><strong>Popular searches:</strong>{popular.map(q=><Link key={q} className="chip" to={searchUrl(q,place,type)}>{q}</Link>)}<div className="quick-actions"><Link to="/careers"><Upload {...iconProps}/> Apply with CV</Link><Link to="/candidates"><Bell {...iconProps}/> Candidate guide</Link></div></div>
        </form>
        <aside className="hire-card" aria-label="For employers"><Users {...iconProps}/><h2>Looking to hire?</h2><p>Get the right talent. We help businesses across the UK attract, shortlist and hire high-quality candidates.</p><Link className="btn btn-green" to="/contact?reason=employer">Recruit with Vorlen <ArrowRight {...iconProps}/></Link></aside>
      </div></section>
      <section className="stats" aria-label="Vorlen recruitment principles"><div className="wrap">{principles.map(({Icon,title,copy})=><div className="stat" key={title}><Icon {...iconProps}/><div><strong>{title}</strong><span>{copy}</span></div></div>)}</div></section>
      <section className="specialisms" id="specialisms"><div className="wrap"><div className="section-head"><div><div className="eyebrow">Our Specialisms</div><h2>Talent Across Key Sectors</h2></div><Link className="text-link" to="/employers">View all specialisms <ArrowRight {...iconProps}/></Link></div><div className="sectors">{sectors.map(({title,image,Icon,to})=><Link key={title} className="sector" to={to}><img src={'/images/home-reference/'+image+'.webp'} alt="" loading="lazy" decoding="async"/><span><Icon {...iconProps}/><b>{title}</b><ArrowRight className="icon end" aria-hidden="true"/></span></Link>)}</div></div></section>
      <section className="why"><div className="wrap"><div className="why-intro"><div className="eyebrow">Why Vorlen</div><h2>A Recruitment Partner<br/>You Can Rely On</h2><p>A focused, personal recruitment service built around the needs of employers and candidates.</p></div>{benefits.map(({Icon,title,copy})=><div className="feature" key={title}><Icon {...iconProps}/><h3>{title}</h3><p>{copy}</p></div>)}</div></section>
      <section className="jobs" id="jobs"><div className="wrap"><div className="section-head"><div><div className="eyebrow">Featured Jobs</div><h2>Latest Opportunities</h2></div><Link className="text-link" to="/careers">View all jobs <ArrowRight {...iconProps}/></Link></div><div className="job-grid" aria-live="polite">{loading?<p className="empty">Loading current vacancies…</p>:error?<p className="empty">Vacancies could not be loaded. <Link className="text-link" to="/careers">Try the careers page</Link></p>:featured.length?featured.map(j=><article key={j.id} className="job-card"><h3><Link to={'/careers/'+encodeURIComponent(publicJobSlug(j))}>{j.title}</Link></h3><p className="location"><MapPin {...iconProps}/>{j.location||'Location not specified'}</p><div className="job-meta"><span><Banknote {...iconProps}/>{pay(j)}</span><span><BriefcaseBusiness {...iconProps}/>{j.employment_type?.replaceAll('_',' ')||'See role details'}</span></div><Link className="job-open" to={'/careers/'+encodeURIComponent(publicJobSlug(j))} aria-label={'View '+j.title}><ArrowRight {...iconProps}/></Link></article>):<p className="empty">No current vacancies to feature. <Link className="text-link" to="/careers">Browse all opportunities</Link></p>}</div></div></section>
      <section className="difference" id="about"><img className="team-photo" src="/images/home-reference/team.webp" alt="Illustrative photograph of recruitment professionals" loading="lazy" decoding="async"/><div className="difference-copy"><div className="eyebrow">The Vorlen Difference</div><h2>A Recruitment Partner That Delivers</h2><p>We combine a people-first approach with a focused hiring process to support candidates and businesses across the UK.</p></div><ul>{['Access to published job opportunities','Focused sector knowledge','A personal, supportive recruitment experience','Long-term career and hiring partnerships'].map(item=><li key={item}><span><Check {...iconProps}/></span>{item}</li>)}</ul></section>
      <section className="cta"><div className="wrap"><div className="cta-copy"><h2>Ready to Hire or Find Your Next Role?</h2><p>Whether you’re looking to grow your team or take the next step in your career, Vorlen is here to help.</p></div><div className="cta-actions"><Link className="btn btn-lime" to="/contact?reason=employer">Hire Talent <ArrowRight {...iconProps}/></Link><Link className="btn btn-outline" to="/careers">Find Jobs <ArrowRight {...iconProps}/></Link></div></div></section>
    </main>
    <footer className="footer"><div className="wrap">
      <div className="footer-brand"><Brand/><p>A UK recruitment agency connecting great talent with great businesses across key sectors.</p></div>
      <div className="footer-contact"><h3>Get in Touch</h3><a href="mailto:contact@vorlen.co.uk"><Mail {...iconProps}/> contact@vorlen.co.uk</a><p><MapPin {...iconProps}/> Manchester, United Kingdom</p><Link to="/contact">Contact Vorlen</Link></div>
      <div className="footer-links"><h3>Quick Links</h3><div><Link to="/">Home</Link><Link to="/employers">Employers</Link><Link to="/candidates">Candidates</Link><a href="#specialisms">Specialisms</a></div><div><Link to="/careers">Jobs</Link><Link to="/about">About Us</Link><Link to="/contact">Contact</Link><Link to="/partners">Partners</Link></div></div>
      <div className="footer-social"><h3>Follow Us</h3><div className="socials"><a href="https://www.linkedin.com/company/vorlen/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Linkedin size={15}/></a><a href="https://www.facebook.com/share/19pqmJPH3v/" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook size={15}/></a></div></div>
    </div><div className="wrap legal" style={{display:'block'}}><p>© {new Date().getFullYear()} Vorlen Ltd · Company No. 17387520 · Registered in England and Wales · Registered office: Piccadilly Business Centre, Unit C Aldow Enterprise Park, Blackett Street, Manchester, M12 6AE · ICO Ref: ZC275029</p><div className="legal-links"><Link to="/privacy">Privacy policy</Link><Link to="/candidate-terms">Candidate terms</Link><Link to="/accessibility">Accessibility</Link><Link to="/privacy#cookies">Cookie policy</Link><CookieSettingsLink/><a href="https://find-and-update.company-information.service.gov.uk/company/17387520" target="_blank" rel="noopener noreferrer">Companies House</a><Link to="/tools/recruitment-fee-calculator">Recruitment fee calculator</Link><Link to="/tools/recruitment-brief-template">Recruitment brief</Link><Link to="/sectors/hgv-driver-recruitment">HGV driver recruitment</Link><Link to="/sectors/telesales-recruitment">Telesales recruitment</Link><Link to="/sectors/transport-logistics-recruitment-cheshire">Transport recruitment</Link></div><div className="footer-extras"><DirectoryVerificationBadge/><GooglePreferredSource/></div><details><summary>Recruitment FAQs</summary>{faqs.map(([q,a])=><div key={q}><strong>{q}</strong><p>{a}</p></div>)}</details></div></footer>
  </div>
}
