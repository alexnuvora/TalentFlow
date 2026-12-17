import './vorlen-employers-reference.css';
import './vorlen-public-refresh.css';
import './vorlen-careers-reference.css';
import MarketingHeader from '../components/MarketingHeader';
import MarketingFooter from '../components/MarketingFooter';
import {useEffect,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {ArrowRight,BriefcaseBusiness,ChevronDown,MapPin,Search} from 'lucide-react';
import {publicSupabase} from '../lib/supabase';
import {setSeo} from '../lib/seo';
import {publicJobSlug,publicJobLocation} from '../lib/publicJobSlug.mjs';
import {publicPay,publicDetail,publicEmployment} from '../lib/publicPay.mjs';

type Opportunity={id:string;slug:string;title:string;location:string|null;employment_type:string;description:string|null;commission_text:string|null;minimum_remuneration_text:string|null;salary_min:number|null;salary_max:number|null;pay_interval:string|null;application_mode?:string};

// Vacancies are published for confidential clients, so street addresses, units and postcodes are
// reduced to a town before they reach the listing, the location filter or search.
const clean=(j:Opportunity):Opportunity=>({...j,location:publicJobLocation(j.location)||null,employment_type:publicEmployment(j),description:publicDetail(j.description)});
// Employment type is free text in the database ("Full-time, Permanent"), so filter on its parts.
const employmentTypes=(value:string|null|undefined)=>String(value||'').split(',').map(t=>t.trim()).filter(Boolean);

export function CareersHeader(){return <MarketingHeader/>}

export function CareersFooter(){return <MarketingFooter/>}

export default function CareersHome({initialJobs}:{initialJobs?:Opportunity[]}={}){
  const [params]=useSearchParams();
  const [jobs,setJobs]=useState<Opportunity[]>(initialJobs?initialJobs.map(clean):[]),[loading,setLoading]=useState(initialJobs===undefined),[error,setError]=useState(false),[query,setQuery]=useState(params.get('q')||''),[place,setPlace]=useState(params.get('location')||''),[type,setType]=useState(params.get('type')||'');
  useEffect(()=>{setQuery(params.get('q')||'');setPlace(params.get('location')||'');setType(params.get('type')||'')},[params]);
  useEffect(()=>{if(window.location.hash==='#opportunities')document.getElementById('opportunities')?.scrollIntoView()},[params]);
  async function loadJobs(){setLoading(true);setError(false);const r=await publicSupabase.from('jobs').select('id,slug,title,location,employment_type,description,commission_text,minimum_remuneration_text,salary_min,salary_max,pay_interval,application_mode').eq('status','published').order('created_at',{ascending:false});setJobs(((r.data||[]) as Opportunity[]).map(clean));setError(!!r.error);setLoading(false)}
  useEffect(()=>{setSeo({title:'Recruitment opportunities | Vorlen Careers',description:'Explore current vacancies and register interest in future opportunities through Vorlen.',path:'/careers'});void loadJobs()},[]);
  const [sort,setSort]=useState('relevant');
  const types=[...new Set(jobs.flatMap(j=>employmentTypes(j.employment_type)))].sort();
  const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean).map(term=>term.length>3&&term.endsWith('s')?term.slice(0,-1):term);
  const filtered=jobs.filter(j=>terms.every(term=>(j.title+' '+(j.description||'')).toLowerCase().includes(term))&&String(j.location||'').toLowerCase().includes(place.trim().toLowerCase())&&(!type||employmentTypes(j.employment_type).includes(type)));
  const ordered=[...filtered].sort((a,b)=>sort==='title'?a.title.localeCompare(b.title,'en-GB'):sort==='recent'?0:terms.reduce((score,term)=>score+Number(b.title.toLowerCase().includes(term))-Number(a.title.toLowerCase().includes(term)),0));
  const pay=(j:Opportunity)=>publicPay(j);
  const payParts=(j:Opportunity)=>{const value=pay(j);const match=value.match(/^(£[\d,.]+(?:\s*[–—-]\s*£?[\d,.]+)?)/);return match?[match[0],value.slice(match[0].length)]:['',value]};
  const locations=[...new Set(jobs.map(j=>j.location).filter((value):value is string=>Boolean(value)))].sort();
  const excerpt=(s:string|null)=>{const clean=String(s||'').replace(/\s+/g,' ').trim();return clean.length>185?clean.slice(0,182)+'…':clean};

  return <div className="vorlen-home ve-page vs-careers ce-reference">
    <a className="vh-skip" href="#opportunities">Skip to opportunities</a>
    <CareersHeader/>
    <main>
      <section className="ve-hero vs-hero" data-nav-theme="dark"><div className="ve-wrap"><div className="ve-hero-copy"><p className="ve-eyebrow">Jobs through Vorlen</p><h1>Find your next role.<span>See what’s out there.</span></h1><p>Browse current vacancies, read about the roles and apply online with our straightforward process.</p><a className="ve-button ve-button-primary" href="#opportunities">Browse opportunities <ArrowRight size={18} aria-hidden="true"/></a></div></div><div className="ve-hero-image vs-photo" style={{backgroundImage:"url(/images/vorlen-page-02.webp)"}} aria-hidden="true"/></section>
      <section id="opportunities" className="ce-opportunities ve-wrap" data-nav-theme="light" aria-labelledby="ce-heading">
        <form className="ce-filter" onSubmit={e=>{e.preventDefault();document.getElementById('ce-heading')?.scrollIntoView({block:'start'})}} role="search" aria-label="Search vacancies">
          <label><span className="ce-sr-only">Role or keyword</span><div><Search size={19} aria-hidden="true"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search jobs by title or keyword"/></div></label>
          <label><span className="ce-sr-only">Location</span><div><MapPin size={19} aria-hidden="true"/><input list="ce-locations" value={place} onChange={e=>setPlace(e.target.value)} placeholder="Location"/><ChevronDown className="ce-chevron" size={15} aria-hidden="true"/><datalist id="ce-locations">{locations.map(location=><option key={location} value={location}/>)}</datalist></div></label>
          <label><span className="ce-sr-only">Type</span><div><BriefcaseBusiness size={19} aria-hidden="true"/><select value={type} onChange={e=>setType(e.target.value)}><option value="">Type</option>{types.map(t=><option key={t} value={t}>{t.replaceAll('_',' ')}</option>)}</select><ChevronDown className="ce-chevron" size={15} aria-hidden="true"/></div></label>
          <button className="ce-search-button" type="submit">Search</button>
        </form>
        <div className="ce-opportunities-head">
          <div className="ce-heading-group"><h2 id="ce-heading" tabIndex={-1}>Opportunities</h2><p className="ce-count" role="status">{loading?'Loading…':error?'Unavailable':String(filtered.length)+' matching '+(filtered.length===1?'role':'roles')}</p></div>
          <label className="ce-sort"><span>Sort:</span><select aria-label="Sort opportunities" value={sort} onChange={e=>setSort(e.target.value)}><option value="relevant">Most relevant</option><option value="recent">Newest first</option><option value="title">Job title A–Z</option></select><ChevronDown size={15} aria-hidden="true"/></label>
        </div>
        <div className="ce-list" aria-live="polite">
          {loading&&<div role="status" aria-label="Loading opportunities">{[1,2,3].map(n=><article key={n} className="ce-job" style={{opacity:.5}}><span className="ce-job-index">—</span><div className="ce-job-main"><h3>Loading vacancy…</h3><p>Retrieving the latest published opportunities</p></div></article>)}</div>}
          {error&&<div className="careers-state"><h3>We couldn't load opportunities.</h3><p>Please try again. Your search has been preserved.</p><button className="btn" type="button" onClick={()=>void loadJobs()}>Retry loading vacancies</button></div>}
          {!loading&&!error&&ordered.map(j=><article className="ce-job" key={j.id}>
            <div className="ce-job-main">
              <h3><Link to={'/careers/'+encodeURIComponent(publicJobSlug(j))}>{j.title}</Link></h3>
              <div className="ce-job-meta"><span><BriefcaseBusiness size={15} aria-hidden="true"/>{j.application_mode==='register_interest'?'Register interest':j.employment_type?.replaceAll('_',' ')||'Type not specified'}</span><span><MapPin size={15} aria-hidden="true"/><span className="ce-location-text" title={j.location||undefined}>{j.location||'Location not provided'}</span></span></div>
              <p>{excerpt(j.description)}</p>
            </div>
            <div className="ce-job-terms"><span>PAY / TERMS</span><p>{payParts(j)[0]&&<strong>{payParts(j)[0]}</strong>}{payParts(j)[1]}</p></div>
            <Link className="ce-job-link" to={'/careers/'+encodeURIComponent(publicJobSlug(j))} aria-label={'View '+j.title}><ArrowRight size={20} aria-hidden="true"/></Link>
          </article>)}
          {!loading&&!error&&filtered.length===0&&<div className="careers-state"><BriefcaseBusiness size={28}/><h3>No matching opportunities.</h3><p>Try a broader keyword, location or employment type.</p><button className="btn" type="button" onClick={()=>{setQuery('');setPlace('');setType('')}}>Clear filters</button></div>}
        </div>
      </section>

      <section className="ve-cta" data-nav-theme="dark">
        <div className="ve-wrap"><div className="ce-cta-copy"><p className="ve-eyebrow">Not ready to apply?</p><h2>Want to know more about applying through Vorlen?</h2></div>
        <Link className="ve-button ve-button-primary" to="/candidates">Candidate guide <ArrowRight size={15} aria-hidden="true"/></Link></div>
      </section>
    </main>
    <CareersFooter/>
  </div>
}
