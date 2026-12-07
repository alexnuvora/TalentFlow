import {Link,useLocation} from 'react-router-dom';
import {useEffect} from 'react';
import {ArrowRight,BriefcaseBusiness,Calculator,CalendarDays,PoundSterling,FileText,Laptop,Layers,Plus,Search,ShieldCheck,Users} from 'lucide-react';
import MarketingHeader from '../components/MarketingHeader';
import MarketingFooter from '../components/MarketingFooter';
import {permanentFaqs,permanentGuidance} from '../lib/permanentRecruitmentSeo.mjs';
import './vorlen-employers-reference.css';
import './vorlen-permanent-reference.css';

type PermanentContent={intro:string;audience:string;points:[string,string][];sections:{title:string;copy:string}[];ctaTo:string;ctaLabel:string;ctaTitle:string;ctaCopy:string};
const processIcons=[BriefcaseBusiness,Search,Users,ShieldCheck];
const benefitIcons=[Layers,Laptop,PoundSterling,CalendarDays];
const arrow=<ArrowRight className="ve-arrow" aria-hidden="true"/>;
const resources=[
 {Icon:Calculator,title:'Calculate your recruitment fee',copy:'Estimate a permanent placement fee and compare percentages before instructing an agency.',to:'/tools/recruitment-fee-calculator'},
 {Icon:FileText,title:'Prepare your vacancy brief',copy:'Use our free template to clearly define the role, requirements and success criteria.',to:'/tools/recruitment-brief-template'}
];
export default function PermanentRecruitmentReference({page,related}:{page:PermanentContent;related:[string,string][]}){
 const location=useLocation();
 useEffect(()=>{if(location.pathname!=='/services/permanent-recruitment'||location.hash!=='#recruitment-process')return;const frame=requestAnimationFrame(()=>{const target=document.getElementById('recruitment-process');target?.focus({preventScroll:true});target?.scrollIntoView({block:'start',behavior:'instant'})});return()=>cancelAnimationFrame(frame)},[location.pathname,location.hash,location.key]);
 const benefits=[...page.sections.map((section,i)=>({...section,title:i===1?'Technology supports recruiter judgement':section.title})),{title:'Transparent commercial terms',copy:'Our standard permanent placement fee is 15% of the agreed first-year salary, subject to written terms. We agree the fee, payment trigger and applicable terms before sourcing begins.'},{title:'What happens next',copy:'Tell us the job title, salary range, location, working pattern and essential experience. We will discuss the search approach, review relevant candidates and explain the evidence behind each introduction.'}];
 return <div className="vorlen-home ve-page vr-page">
  <a className="vh-skip" href="#main">Skip to content</a><MarketingHeader/>
  <main id="main">
   <section className="ve-hero vr-hero" data-nav-theme="dark" aria-labelledby="vr-title">
    <div className="ve-wrap vr-hero-inner"><div className="ve-hero-copy vr-hero-copy">
     <p className="ve-eyebrow">Permanent recruitment</p>
     <h1 id="vr-title">Permanent recruitment for UK employers, <span>from brief to placement.</span></h1>
     <p>{page.intro}</p>
     <div className="ve-actions vr-actions"><Link className="ve-button ve-button-primary" to={page.ctaTo}>Talk to Vorlen {arrow}</Link><Link className="ve-button ve-button-outline" to="/services/permanent-recruitment#recruitment-process">How it works {arrow}</Link></div>
    </div></div>
    <div className="ve-hero-image vr-hero-photo"><img src="/images/vorlen-page-07.webp" alt="Illustrative recruitment discussion between professionals in an office" width={1450} height={840} loading="eager" decoding="async" fetchPriority="high"/></div>
   </section>
   <section id="recruitment-process" tabIndex={-1} className="ve-section vr-process" data-nav-theme="light" aria-labelledby="vr-process-title"><div className="ve-wrap">
    <div className="ve-section-head"><div><p className="ve-eyebrow">Our permanent recruitment process</p><h2 id="vr-process-title">From vacancy to placement.</h2></div><Link className="ve-text-link" to="/our-approach">See the process in detail {arrow}</Link></div>
    <div className="ve-process-grid">{page.points.map(([title,copy],i)=>{const Icon=processIcons[i]||BriefcaseBusiness;return <article className="ve-step" key={title}><div className="ve-step-top"><span>{String(i+1).padStart(2,'0')}</span><Icon aria-hidden="true"/></div><h3>{title}</h3><p>{copy}</p></article>})}</div>
   </div></section>
   <section className="ve-section vr-benefits" data-nav-theme="light" aria-labelledby="vr-benefits-title"><div className="ve-wrap">
    <div className="ve-section-head"><div><p className="ve-eyebrow">Why it works</p><h2 id="vr-benefits-title">A focused, reliable hiring process.</h2></div></div>
    <div className="vr-benefit-grid">{benefits.map(({title,copy},i)=>{const Icon=benefitIcons[i]||Layers;return <article className="vr-benefit" key={title}><span className="ve-resource-icon"><Icon aria-hidden="true"/></span><div><h3>{title}</h3><p>{copy}</p>{i===3&&<Link className="ve-text-link" to="/contact?reason=employer">Discuss your vacancy {arrow}</Link>}</div></article>})}</div>
   </div></section>
   <section className="ve-section vr-resources" data-nav-theme="light" aria-labelledby="vr-resources-title"><div className="ve-wrap">
    <div className="ve-section-head"><div><p className="ve-eyebrow">Employer resources</p><h2 id="vr-resources-title">Tools to support your hiring.</h2></div></div>
    <div className="ve-resource-grid">{resources.map(({Icon,title,copy,to})=><Link className="ve-resource" to={to} key={to}><span className="ve-resource-icon"><Icon aria-hidden="true"/></span><div><h3>{title}</h3><p>{copy}</p></div><span className="ve-resource-arrow">{arrow}</span></Link>)}</div>
    <details className="ve-detail vr-guidance"><summary>More about our permanent recruitment service <Plus aria-hidden="true"/></summary><div className="ve-detail-body"><p>{page.audience}</p>{permanentGuidance.map(copy=><p key={copy}>{copy}</p>)}<p>People review candidates. We take care with candidate information.</p><nav aria-label="Related recruitment pages" className="ve-detail-links">{related.map(([to,label])=><Link className="ve-text-link" to={to} key={to}>{label} {arrow}</Link>)}</nav></div></details>
   </div></section>
   <section className="ve-faq ve-section vr-faq" data-nav-theme="light" aria-labelledby="vr-faq-title"><div className="ve-wrap vr-faq-grid">
    <div className="ve-section-head"><div><p className="ve-eyebrow">Common questions</p><h2 id="vr-faq-title">Questions we often hear.</h2></div></div>
    <div className="ve-faq-list">{permanentFaqs.map(([q,a])=><details key={q}><summary>{q}<Plus aria-hidden="true"/></summary><p>{a}</p></details>)}</div>
   </div></section>
   <section className="ve-cta vr-final" data-nav-theme="dark" aria-labelledby="vr-cta-title"><div className="ve-wrap vr-cta"><div><h2 id="vr-cta-title">{page.ctaTitle==='Have a permanent vacancy?'?<>Have a <span>permanent vacancy?</span></>:page.ctaTitle}</h2><p>{page.ctaCopy}</p></div><Link className="ve-button ve-button-primary" to={page.ctaTo}>{page.ctaLabel} {arrow}</Link></div></section>
  </main><MarketingFooter/>
 </div>
}
