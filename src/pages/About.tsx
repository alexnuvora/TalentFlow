import './vorlen-employers-reference.css';
import './vorlen-public-refresh.css';
import MarketingFooter from '../components/MarketingFooter';
import {CookieSettingsLink} from '../components/WebsitePrivacy';
import {useEffect} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,CheckCircle2,Handshake,SearchCheck,Users} from 'lucide-react';
import MarketingHeader from '../components/MarketingHeader';
import VorlenBrand from '../components/VorlenBrand';
import DirectoryVerificationBadge from '../components/DirectoryVerificationBadge';
import {orgSchema,setSeo} from '../lib/seo';

const principles=[
  {icon:Users,title:'We listen before we search',copy:'We get to know the role, the team and what a successful hire really looks like.'},
  {icon:SearchCheck,title:'People, not piles of CVs',copy:'Every candidate introduction is reviewed by a person, with a clear explanation of why they may be a fit.'},
  {icon:Handshake,title:'No surprises on fees',copy:'We agree the brief and commercial terms in writing before recruitment begins.'}
];
const steps=[
  {title:'Understand the role',copy:'We talk through the skills, salary, location and priorities that matter.'},
  {title:'Find relevant people',copy:'We source and engage candidates against the agreed brief.'},
  {title:'Review and introduce',copy:'We assess relevant experience and share considered introductions.'},
  {title:'Support the decision',copy:'We help coordinate interviews, feedback and next steps.'}
];
export default function About(){
  useEffect(()=>setSeo({title:'About Vorlen | People-first UK Recruitment',description:'Vorlen is a Greater Manchester permanent recruitment agency offering UK employers human-reviewed shortlists and clear written fees.',path:'/about',jsonLd:[orgSchema()]}),[]);
  return <div className="vorlen-home ve-page vs-about">

    <a className="vh-skip" href="#main">Skip to content</a>
    <MarketingHeader/>
    <main id="main">
      <section className="ve-hero vs-hero" data-nav-theme="dark">
        <div className="ve-hero-image vs-photo" style={{backgroundImage:"url(/images/vorlen-page-16.webp)"}} aria-hidden="true"/>
        <div className="ve-wrap"><div className="ve-hero-copy"><p className="ve-eyebrow">ABOUT VORLEN · UK RECRUITMENT</p><h1>Hiring is about people. <span>So are we.</span></h1><p className="about-hero-lead">We help UK businesses find the right people for the roles that matter. Thoughtful recruitment, human-reviewed introductions and straightforward conversations from the first brief to the final decision.</p><Link className="ve-button ve-button-primary" to="/contact?reason=employer">Let's talk about your next hire <ArrowRight size={18}/></Link></div></div>
      </section>
      <section className="about-section"><div className="ve-wrap about-grid"><div><p className="ve-eyebrow">WHO WE ARE</p><h2 className="about-heading">A recruitment partner that gets to know your business.</h2><div className="about-copy"><p>Vorlen is a UK permanent recruitment company based in Greater Manchester. We work with employers who want a clearer, more considered way to hire.</p><p>Whether you're making a crucial first hire or growing an established team, we start by understanding what you need — not by sending you a stack of CVs.</p><p>We support recruitment across engineering, technology, sales, finance and business operations, depending on the vacancy and brief.</p><p>Vorlen Ltd is registered in England and Wales (company number 17387520). You can <a href="https://find-and-update.company-information.service.gov.uk/company/17387520">verify our company registration</a>. Contact our recruitment team directly at <a href="mailto:contact@vorlen.co.uk">contact@vorlen.co.uk</a>.</p></div></div><aside className="about-quote"><div className="about-quote-mark" aria-hidden="true">“</div><p>Good recruitment isn't about sending more candidates. It's about introducing the right people for the right reasons.</p><span>THE VORLEN APPROACH</span></aside></div></section>
      <section className="about-section about-values"><div className="ve-wrap"><div className="about-section-intro"><p className="ve-eyebrow">WHAT MATTERS TO US</p><h2 className="about-heading">Recruitment done with care and clarity.</h2><p className="about-copy">We use practical technology to make the process smoother, but people remain at the heart of every hiring decision.</p></div><div className="about-cards">{principles.map(({icon:Icon,title,copy})=><article className="about-card" key={title}><div className="about-card-icon"><Icon size={26} aria-hidden="true"/></div><h3>{title}</h3><p>{copy}</p></article>)}</div></div></section>
      <section className="about-section"><div className="ve-wrap"><p className="ve-eyebrow">HOW WE WORK</p><h2 className="about-heading">A clear process. From brief to shortlist.</h2><p className="about-copy" style={{maxWidth:680}}>Every vacancy is different, but the principles stay the same: listen carefully, search purposefully and communicate clearly.</p><div className="about-process">{steps.map((step,i)=><div className="about-step" key={step.title}><strong>0{i+1}</strong><h3>{step.title}</h3><p>{step.copy}</p></div>)}</div></div></section>
      <section className="ve-wrap" aria-label="Our fees"><div className="about-fee"><div><p className="ve-eyebrow" style={{color:'#c7ed70'}}>STRAIGHTFORWARD FEES</p><h2>Know where you stand before we start.</h2><p>Our standard permanent placement fee is 15% of the agreed first-year salary, subject to written terms. We confirm fees and payment terms before beginning a search.</p></div><div className="about-fee-number">15%</div></div></section>
      <div className="ve-wrap about-local"><CheckCircle2 size={19} aria-hidden="true"/> Based in Greater Manchester. Supporting employers across the UK.</div>
      <section className="ve-cta" data-nav-theme="dark"><div className="ve-wrap"><p className="vp-kicker vp-kicker-light">LET'S WORK TOGETHER</p><h2>Great teams start with a conversation.</h2><p>Tell us about the people you're looking for. We'll take it from there, together.</p><Link className="ve-button ve-button-primary" to="/contact?reason=employer">Discuss a vacancy <ArrowRight size={17}/></Link></div></section>
    </main>
    <MarketingFooter/>
  </div>;
}
