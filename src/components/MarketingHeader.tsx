import {memo,useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {ArrowRight,ChevronDown} from 'lucide-react';
import VorlenBrand from './VorlenBrand';
import '../pages/vorlen-home-reference.css';
import '../pages/vorlen-header-nav.css';
const iconProps={className:'vh-icon','aria-hidden':true as const};
const specialisms=[['/sectors/engineering','Engineering'],['/sectors/childrens-residential-care-recruitment','Residential care'],['/sectors/hgv-driver-recruitment','HGV & logistics'],['/sectors/transport-logistics-recruitment-cheshire','Transport operations'],['/sectors/sales-business-development','Sales'],['/sectors/finance-accounting','Accounting & finance'],['/sectors/technology','Technology'],['/sectors/office-support','Office support'],['/sectors/industrial','Industrial']];
function MarketingHeader(){
 const location=useLocation();
 const [signedIn,setSignedIn]=useState(false);
 useEffect(()=>{
  let active=true,loading=false,unsubscribe:(()=>void)|undefined,idle:number|undefined,timer:number|undefined;
  const cancelScheduled=()=>{if(idle!==undefined){window.cancelIdleCallback(idle);idle=undefined}if(timer!==undefined){window.clearTimeout(timer);timer=undefined}};
  // A storage hint only decides whether to load the SDK. It never grants access.
  const restore=()=>{
   if(!active||loading||unsubscribe||idle!==undefined||timer!==undefined)return;
   let hint=true;
   try{const project=new URL(import.meta.env.VITE_SUPABASE_URL).hostname.split('.')[0];hint=Boolean(localStorage.getItem('sb-'+project+'-auth-token'))}catch{}
   if(!hint)return;
   const load=()=>{idle=undefined;timer=undefined;if(!active||loading||unsubscribe)return;loading=true;
   void import('../lib/supabase').then(({supabase})=>{
    if(!active)return;
    const{data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{if(active)setSignedIn(Boolean(session))});
    unsubscribe=()=>subscription.unsubscribe();
   }).catch(()=>{if(active)setSignedIn(false)}).finally(()=>{loading=false});};
   // Session verification is secondary to the public page's first render. Never use a storage hint to grant access.
   if(typeof window.requestIdleCallback==='function')idle=window.requestIdleCallback(load,{timeout:1000});
   else timer=window.setTimeout(load,0);
  };
  restore();window.addEventListener('storage',restore);window.addEventListener('pageshow',restore);
  return()=>{active=false;cancelScheduled();unsubscribe?.();window.removeEventListener('storage',restore);window.removeEventListener('pageshow',restore)};
 },[]);
 const [open,setOpen]=useState(false),[dark,setDark]=useState(()=>['/','/about','/employers','/services/permanent-recruitment','/contact','/careers','/candidates','/partners','/our-approach','/tools/recruitment-brief-template'].includes(location.pathname)||/^\/(services|sectors|locations|guides)\//.test(location.pathname));
 const overlay=['/','/about','/employers','/services/permanent-recruitment','/contact','/careers','/candidates','/partners','/our-approach','/tools/recruitment-brief-template'].includes(location.pathname)||/^\/(services|sectors|locations|guides)\//.test(location.pathname);
 const [blend,setBlend]=useState(()=>overlay);
 const host=useRef<HTMLDivElement>(null),toggle=useRef<HTMLButtonElement>(null);
 const closeDropdowns=()=>host.current?.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(el=>{el.open=false});
 useEffect(()=>{setOpen(false);closeDropdowns();if(location.hash==='#specialisms')requestAnimationFrame(()=>document.getElementById('specialisms')?.scrollIntoView())},[location.pathname,location.search,location.hash]);
 useEffect(()=>{const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape'){const details=document.activeElement?.closest('details[open]');if(details){details.removeAttribute('open');details.querySelector('summary')?.focus()}else if(open){setOpen(false);toggle.current?.focus()}else closeDropdowns()}};const outside=(event:PointerEvent)=>{if(host.current&&!host.current.contains(event.target as Node)){setOpen(false);closeDropdowns()}};document.addEventListener('keydown',onKey);document.addEventListener('pointerdown',outside);return()=>{document.removeEventListener('keydown',onKey);document.removeEventListener('pointerdown',outside)}},[open]);
 useEffect(()=>{
  let frame=0;
  const measure=()=>{
   frame=0;
   // The homepage hero's top state is known; avoid synchronous layout and hit-testing on first paint.
   if(location.pathname==='/'&&window.scrollY<=8){setBlend(true);setDark(true);return}
   const bar=host.current?.querySelector('header');
   if(!bar)return;
   const barHeight=bar.getBoundingClientRect().height;
   const y=Math.min(window.innerHeight-1,Math.max(1,barHeight/2));
   const x=Math.min(window.innerWidth-1,Math.max(1,window.innerWidth*.12));
   const underneath=document.elementsFromPoint(x,y).find(el=>!host.current?.contains(el)&&el!==document.body&&el!==document.documentElement);
   // Use the section surface, not individual cards, icons or buttons beneath the header.
   const surface=underneath?.closest('section,footer,main');
   const hero=document.querySelector<HTMLElement>('.vh-hero,.about-hero,.vp-hero,.ve-hero,.vc-hero');
   const heroRect=hero?.getBoundingClientRect();
   const atHeroTop=Boolean(overlay&&heroRect&&heroRect.top>=-8&&heroRect.bottom>barHeight);
   let isDark=atHeroTop;
   if(surface&&!atHeroTop){
    if(surface.matches('[data-nav-theme="dark"],.vh-hero,.vh-cta,.vh-footer,.about-hero,.vp-hero,.vp-final,.seo-final-cta'))isDark=true;
    else if(surface.matches('[data-nav-theme="light"],.vh-stats,.vh-specialisms,.vh-why,.vh-jobs,.vh-difference,.vh-employer-information,.vh-home-faq'))isDark=false;
    else for(let el:Element|null=surface;el&&el!==document.documentElement;el=el.parentElement){
      const bg=getComputedStyle(el).backgroundColor.match(/[\d.]+/g)?.map(Number);
      if(bg&&bg.length>=3&&(bg.length===3||bg[3]>.85)){isDark=(.2126*bg[0]+.7152*bg[1]+.0722*bg[2])<105;break}
    }
   }
   setBlend(atHeroTop);
   setDark(isDark);
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure)};
  schedule();
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});
  const observer=new ResizeObserver(schedule);observer.observe(document.body);
  return()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule)};
 },[location.pathname,location.search]);
 const navLink=(to:string,label:string)=><Link className={[location.pathname===to?'vh-active':'',to==='/login'?'vh-workspace-link':''].filter(Boolean).join(' ')||undefined} aria-current={location.pathname===to?'page':undefined} to={to}>{label}</Link>;
 return <div className={'vorlen-home vh-header-shell'+(overlay?' vh-header-overlay':'')+(dark&&!open?' vh-header-dark':'')+(dark&&blend&&!open?' vh-header-blended':'')} ref={host} data-nav-tone={dark&&!open?'dark':'light'} data-nav-blended={dark&&blend&&!open?'true':'false'}><header className="vh-header"><div className="vh-wrap"><VorlenBrand/><nav id="home-navigation" className={'vh-nav'+(open?' vh-open':'')} aria-label="Primary navigation" onClick={e=>{if((e.target as HTMLElement).closest('a')){setOpen(false);closeDropdowns()}}}>
 {navLink('/employers','Employers')}
 <details><summary>Services <ChevronDown {...iconProps}/></summary><div className="vh-dropdown"><Link to="/services/permanent-recruitment">Permanent recruitment</Link><Link to="/services/candidate-sourcing">Candidate sourcing</Link><Link to="/services/recruitment-for-smes">Recruitment for SMEs</Link><Link to="/tools/recruitment-fee-calculator">Fee calculator</Link><Link to="/tools/recruitment-brief-template">Recruitment brief</Link><Link to="/partners">Partner network</Link></div></details>
 <details><summary>Candidates <ChevronDown {...iconProps}/></summary><div className="vh-dropdown"><Link to="/candidates">Candidate guide</Link><Link to="/careers">Find jobs</Link><Link to="/candidate-terms">Candidate terms</Link></div></details>
 <details><summary>Specialisms <ChevronDown {...iconProps}/></summary><div className="vh-dropdown">{specialisms.map(([to,label])=><Link key={to} to={to}>{label}</Link>)}</div></details>
 {navLink('/careers','Jobs')}{navLink('/about','About')}{navLink('/contact','Contact')}{navLink('/login',signedIn?'My workspace':'Sign in')}
 </nav><Link className="vh-btn vh-btn-lime" to="/contact?reason=employer">Get in Touch <ArrowRight {...iconProps}/></Link><button ref={toggle} className="vh-menu-toggle" type="button" aria-label={open?'Close menu':'Open menu'} aria-expanded={open} aria-controls="home-navigation" onClick={()=>setOpen(value=>!value)}><svg className="vh-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" focusable="false"><path className="vh-menu-line-top" d="M3 6h18"/><path className="vh-menu-line-middle" d="M3 12h18"/><path className="vh-menu-line-bottom" d="M3 18h18"/></svg></button></div></header></div>
}
export default memo(MarketingHeader);
