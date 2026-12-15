import {PayNotes} from '../components/HiringNotes';
import VacancyReview from '../components/VacancyReview';
import {Link} from 'react-router-dom';
import {ArrowRight,BriefcaseBusiness,Calculator,Check,ChevronDown,FileText,Layers,MapPin,Search,ShieldCheck,Users,PoundSterling} from 'lucide-react';
import MarketingHeader from '../components/MarketingHeader';
import MarketingFooter from '../components/MarketingFooter';
import EmployerEnquiryForm from '../components/EmployerEnquiryForm';
import {employerFaqs,employerGuidance} from '../lib/employerSeo.mjs';
import './vorlen-employers-reference.css';

type EmployerContent={intro:string;audience:string;points:[string,string][];sections:{title:string;copy:string}[];ctaTo:string;ctaLabel:string;ctaCopy:string};
const enquiry='/contact?reason=employer';
const steps=[
 {Icon:BriefcaseBusiness,title:'Define the brief',copy:'We get to know the role, salary, working pattern and must-haves for a successful hire.'},
 {Icon:Search,title:'Search the market',copy:'We proactively find and speak to suitable candidates, including those not actively applying.'},
 {Icon:Users,title:'Review and shortlist',copy:'We provide a considered shortlist with relevant experience, evidence and key points to explore.'},
 {Icon:ShieldCheck,title:'Make the hire',copy:'You retain the final decision, with our support through interviews and placement.'}
];
const trust=[
 {Icon:Users,title:'Vetted candidates',copy:'Relevant experience reviewed'},
 {Icon:Layers,title:'Specialist sectors',copy:'Focused sector knowledge'},
 {Icon:PoundSterling,title:'Transparent fees',copy:'15% standard fee, subject to terms'},
 {Icon:MapPin,title:'UK-wide search',copy:'Manchester based, national reach'}
];
const resources=[
 {Icon:Calculator,title:'Calculate your recruitment fee',copy:'Estimate a permanent placement fee and compare percentages before instructing an agency.',to:'/tools/recruitment-fee-calculator'},
 {Icon:FileText,title:'Prepare your vacancy brief',copy:'Use our free template to define the role, requirements and success criteria.',to:'/tools/recruitment-brief-template'}
];
const arrow=<ArrowRight className="ve-arrow" aria-hidden="true"/>;
export default function EmployersReference({page,related}:{page:EmployerContent;related:[string,string][]}){
 return <div className="vorlen-home ve-page"><a className="vh-skip" href="#main">Skip to content</a><MarketingHeader/><main id="main">
 <section className="ve-hero vl-intro" data-nav-theme="dark" aria-labelledby="ve-title"><div className="ve-hero-image" aria-hidden="true"/><div className="ve-wrap vl-inner"><div className="ve-hero-copy"><p className="ve-eyebrow">Permanent recruitment for UK employers</p><h1 id="ve-title">Still trying to <span>fill a vacancy?</span></h1><p>Tell us where hiring has stalled. We’ll review the role by email before you decide whether to start a search. Our standard placement fee is 15% of first-year salary, agreed in writing.</p><div className="ve-actions"><a className="ve-button ve-button-primary" href="#vacancy-enquiry">Discuss your vacancy {arrow}</a><Link className="ve-button ve-button-outline" to="/tools/recruitment-fee-calculator">Calculate fees {arrow}</Link></div></div><VacancyReview/></div></section>
 <section className="ve-trust" data-nav-theme="light" aria-label="Recruitment service highlights"><div className="ve-wrap ve-trust-grid">{trust.map(({Icon,title,copy})=><div className="ve-trust-item" key={title}><Icon aria-hidden="true"/><div><h2>{title}</h2><p>{copy}</p></div></div>)}</div></section>
 <section className="ve-process ve-section" data-nav-theme="light" aria-labelledby="ve-process-title"><div className="ve-wrap"><div className="ve-section-head"><div><p className="ve-eyebrow">Our recruitment process</p><h2 id="ve-process-title">From vacancy to placement.</h2></div><Link className="ve-text-link" to="/our-approach">How it works in detail {arrow}</Link></div><div className="ve-process-grid">{steps.map(({Icon,title,copy},i)=><article className="ve-step" key={title}><div className="ve-step-top"><span>{String(i+1).padStart(2,'0')}</span><Icon aria-hidden="true"/></div><h3>{title}</h3><p>{copy}</p></article>)}</div>
 <details className="ve-detail"><summary>More about our permanent recruitment service <ChevronDown aria-hidden="true"/></summary><div className="ve-detail-body"><h3>Permanent recruitment built around your vacancy</h3><p>{page.intro}</p><p>{page.audience}</p>{page.points.map(([title,copy])=><div key={title}><h3>{title}</h3><p>{copy}</p></div>)}{employerGuidance.map(copy=><p key={copy}>{copy}</p>)}<h3>Start with a short vacancy brief</h3><p>Tell us the job title, salary range, location, working pattern and essential experience. We will discuss the search approach, review relevant candidates and explain the evidence behind each introduction.</p><div className="ve-detail-links"><Link className="ve-text-link" to={enquiry}>Discuss your vacancy {arrow}</Link><Link className="ve-text-link" to="/careers">View opportunities {arrow}</Link>{related.map(([to,label])=><Link key={to} className="ve-text-link" to={to}>{label} {arrow}</Link>)}</div></div></details>
 </div></section>
 <section className="ve-difference" data-nav-theme="light" aria-labelledby="ve-difference-title"><img className="ve-difference-photo" src="/images/vorlen-team-meeting.webp" alt="Illustrative image of professionals discussing recruitment in an office" loading="lazy" decoding="async"/><div className="ve-difference-copy"><p className="ve-eyebrow">The Vorlen difference</p><h2 id="ve-difference-title">Quality over quantity.</h2><p>A focused, people-first approach that delivers meaningful introductions, not a pile of CVs.</p><Link className="ve-text-link" to="/about">About Vorlen {arrow}</Link></div><ul>{['Recruiter-reviewed candidate introductions','Focused sector knowledge','A personal, supportive experience','Long-term hiring partnerships'].map(item=><li key={item}><span><Check aria-hidden="true"/></span>{item}</li>)}</ul></section>
 <section className="ve-resources ve-section" data-nav-theme="light" aria-labelledby="ve-resources-title"><div className="ve-wrap"><div className="ve-section-head"><div><p className="ve-eyebrow">Employer resources</p><h2 id="ve-resources-title">Tools to support your hiring.</h2></div></div><div className="ve-resource-grid">{resources.map(({Icon,title,copy,to})=><Link className="ve-resource" to={to} key={to}><span className="ve-resource-icon"><Icon aria-hidden="true"/></span><div><h3>{title}</h3><p>{copy}</p></div><span className="ve-resource-arrow">{arrow}</span></Link>)}</div><details className="ve-detail"><summary>How we review candidates and agree fees <ChevronDown aria-hidden="true"/></summary><div className="ve-detail-body">{page.sections.map(section=><div key={section.title}><h3>{section.title}</h3><p>{section.copy}</p></div>)}<h3>Understand the fee before a search starts</h3><p>Our standard permanent placement fee is 15% of the agreed first-year salary, subject to written terms. We agree the fee, payment trigger and applicable terms before sourcing begins.</p></div></details></div></section>
 <PayNotes/>
 <section className="ve-cta" data-nav-theme="dark" aria-labelledby="ve-cta-title"><div className="ve-wrap"><h2 id="ve-cta-title">Ready to hire for a <span>permanent role?</span></h2><p>{page.ctaCopy}</p><a className="ve-button ve-button-primary" href="#vacancy-enquiry">Discuss your vacancy {arrow}</a></div></section>
 <EmployerEnquiryForm/>
 <section className="ve-faq ve-section ve-faq-bottom" data-nav-theme="light" aria-labelledby="ve-faq-title"><div className="ve-wrap"><div className="ve-section-head"><div><p className="ve-eyebrow">Common questions</p><h2 id="ve-faq-title">Questions we often hear.</h2></div></div><div className="ve-faq-list">{employerFaqs.map(([q,a])=><details key={q}><summary>{q}<ChevronDown aria-hidden="true"/></summary><p>{a}</p></details>)}</div></div></section>
 </main><MarketingFooter/></div>
}
