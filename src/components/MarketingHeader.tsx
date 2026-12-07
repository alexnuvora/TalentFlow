import {useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {ArrowRight,ChevronDown,Menu,X} from 'lucide-react';
import {VorlenMark} from './VorlenBrand';
import '../pages/vorlen-home-reference.css';
const iconProps={className:'vh-icon','aria-hidden':true as const};
const specialisms=[['/sectors/engineering','Engineering'],['/sectors/childrens-residential-care-recruitment','Residential care'],['/sectors/hgv-driver-recruitment','HGV & logistics'],['/sectors/transport-logistics-recruitment-cheshire','Transport operations'],['/sectors/sales-business-development','Sales'],['/sectors/finance-accounting','Accounting & finance'],['/sectors/technology','Technology'],['/careers?q=office','Office support'],['/careers?q=industrial','Industrial']];
export default function MarketingHeader(){
 const [open,setOpen]=useState(false),[dark,setDark]=useState(false),location=useLocation();
 const overlay=location.pathname==='/'||location.pathname==='/about';
 const host=useRef<HTMLDivElement>(null),toggle=useRef<HTMLButtonElement>(null);
 const closeDropdowns=()=>host.current?.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(el=>{el.open=false});
 useEffect(()=>{setOpen(false);closeDropdowns();if(location.hash==='#specialisms')requestAnimationFrame(()=>document.getElementById('specialisms')?.scrollIntoView())},[location.pathname,location.search,location.hash]);
 useEffect(()=>{const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape'){const details=document.activeElement?.closest('details[open]');if(details){details.removeAttribute('open');details.querySelector('summary')?.focus()}else if(open){setOpen(false);toggle.current?.focus()}else closeDropdowns()}};const outside=(event:PointerEvent)=>{if(host.current&&!host.current.contains(event.target as Node)){setOpen(false);closeDropdowns()}};document.addEventListener('keydown',onKey);document.addEventListener('pointerdown',outside);return()=>{document.removeEventListener('keydown',onKey);document.removeEventListener('pointerdown',outside)}},[open]);
 useEffect(()=>{
  let frame=0;
  const measure=()=>{
   const bar=host.current?.querySelector('header');
   if(!bar)return;
   const y=Math.min(window.innerHeight-1,Math.max(1,bar.getBoundingClientRect().height/2));
   const x=Math.min(window.innerWidth-1,Math.max(1,window.innerWidth*.12));
   const underneath=document.elementsFromPoint(x,y).find(el=>!host.current?.contains(el)&&el!==document.body&&el!==document.documentElement);
   let isDark=false;
   if(underneath){
    const marked=underneath.closest('[data-nav-theme],.vh-hero,.vh-cta,.vh-footer,.about-hero,.vp-final,.seo-final-cta');
    if(marked)isDark=marked.getAttribute('data-nav-theme')!=='light';
    else for(let el:Element|null=underneath;el&&el!==document.documentElement;el=el.parentElement){
      const bg=getComputedStyle(el).backgroundColor.match(/[\d.]+/g)?.map(Number);
      if(bg&&bg.length>=3&&(bg.length===3||bg[3]>.85)){isDark=(.2126*bg[0]+.7152*bg[1]+.0722*bg[2])<105;break}
    }
   }
   setDark(isDark);
  };
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure)};
  schedule();
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});
  const observer=new ResizeObserver(schedule);observer.observe(document.body);
  return()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule)};
 },[location.pathname,location.search]);
 const navLink=(to:string,label:string)=><Link className={location.pathname===to?'vh-active':undefined} aria-current={location.pathname===to?'page':undefined} to={to}>{label}</Link>;
 return <div className={'vorlen-home vh-header-shell'+(overlay?' vh-header-overlay':'')+(dark&&!open?' vh-header-dark':'')} ref={host} data-nav-tone={dark&&!open?'dark':'light'}><header className="vh-header"><div className="vh-wrap"><Link className="vh-brand" to="/" aria-label="Vorlen home"><span className="vh-brand-mark"><VorlenMark/></span><span><strong>Vorlen</strong> Ltd</span></Link><nav id="home-navigation" className={'vh-nav'+(open?' vh-open':'')} aria-label="Primary navigation" onClick={e=>{if((e.target as HTMLElement).closest('a')){setOpen(false);closeDropdowns()}}}>
 {navLink('/','Home')}
 <details><summary>Employers <ChevronDown {...iconProps}/></summary><div className="vh-dropdown"><Link to="/employers">For employers</Link><Link to="/services/permanent-recruitment">Permanent recruitment</Link><Link to="/services/candidate-sourcing">Candidate sourcing</Link><Link to="/services/recruitment-for-smes">Recruitment for SMEs</Link><Link to="/tools/recruitment-fee-calculator">Fee calculator</Link><Link to="/tools/recruitment-brief-template">Recruitment brief</Link><Link to="/partners">Partner network</Link></div></details>
 <details><summary>Candidates <ChevronDown {...iconProps}/></summary><div className="vh-dropdown"><Link to="/candidates">Candidate guide</Link><Link to="/careers">Find jobs</Link><Link to="/candidate-terms">Candidate terms</Link></div></details>
 <details><summary>Specialisms <ChevronDown {...iconProps}/></summary><div className="vh-dropdown">{specialisms.map(([to,label])=><Link key={to} to={to}>{label}</Link>)}</div></details>
 {navLink('/careers','Jobs')}{navLink('/about','About')}{navLink('/contact','Contact')}{navLink('/login','Sign in')}
 </nav><Link className="vh-btn vh-btn-lime" to="/contact?reason=employer">Get in Touch <ArrowRight {...iconProps}/></Link><button ref={toggle} className="vh-menu-toggle" type="button" aria-label={open?'Close menu':'Open menu'} aria-expanded={open} aria-controls="home-navigation" onClick={()=>setOpen(value=>!value)}>{open?<X/>:<Menu/>}</button></div></header></div>
}
