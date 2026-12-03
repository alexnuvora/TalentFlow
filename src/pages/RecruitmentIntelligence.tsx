import {useEffect,useMemo,useState} from 'react';
import HiringDiscovery from '../components/HiringDiscovery';
import LiveResearch from '../components/LiveResearch';
import ContactResearch from '../components/ContactResearch';
import BusinessEnrichment from '../components/BusinessEnrichment';
import AiOutreachDraft from '../components/AiOutreachDraft';
import AgnesReadiness from '../components/AgnesReadiness';
import CampaignPlanner from '../components/CampaignPlanner';
import CampaignTracking from '../components/CampaignTracking';
import CampaignExecution from '../components/CampaignExecution';
import ProspectMeetings from '../components/ProspectMeetings';
import MostPlaceableCandidate from '../components/MostPlaceableCandidate';
import TalentSourcing from '../components/TalentSourcing';
import {Link} from 'react-router-dom';
import {Search,RefreshCw,ExternalLink,Copy,BrainCircuit} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {useWorkspaceAccess} from '../lib/access';
import {Card,Button,Badge} from '../components/Ui';
import {classifyOpportunity,draftIntroduction,safeSource} from '../lib/recruitmentIntelligence.mjs';
import type {Prospect,Signal,Stage} from '../lib/recruitmentIntelligence.mjs';

const labels:Record<Stage,string>={verified:'Current vacancy evidence',recheck:'Recheck source',research:'Research required',excluded:'Excluded from queue'};
const sections=[{id:'opportunities',label:'Opportunities'},{id:'research',label:'Research & contacts'},{id:'campaigns',label:'Campaigns & delivery'},{id:'talent',label:'Talent sourcing'},{id:'meetings',label:'Meetings & reporting'}] as const;
type Section=typeof sections[number]['id'];
const stages:Stage[]=['verified','recheck','research','excluded'];
const formatDate=(v?:string|null)=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleDateString('en-GB'):'Not recorded';
const researchUrl=(name:string)=>'https://www.google.com/search?q='+encodeURIComponent('"'+name+'" careers vacancies UK');

export default function RecruitmentIntelligence(){
 const access=useWorkspaceAccess();
 const [clients,setClients]=useState<Prospect[]>([]),[signals,setSignals]=useState<Signal[]>([]);
 const [loadedCompany,setLoadedCompany]=useState<string|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [readyCompany,setReadyCompany]=useState<string|null>(null);
 const [section,setSection]=useState<Section>('opportunities');
 const [revision,setRevision]=useState(0),[search,setSearch]=useState(''),[filter,setFilter]=useState<Stage|'all'>('all');
 const [selected,setSelected]=useState<{clientId:string;signalId:string}|null>(null),[copyMessage,setCopyMessage]=useState('');
 const [now,setNow]=useState(Date.now());
 const companyId=access.companyId,allowed=access.canManageWorkspace;
 useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),60000);return()=>window.clearInterval(timer)},[]);
 useEffect(()=>{
  let active=true;
  setReadyCompany(null);setClients([]);setSignals([]);setLoadedCompany(null);setSelected(null);setCopyMessage('');
  setLoading(true);setError('');
  if(!companyId||!allowed){setLoading(false);return}
  async function load(){
   const allClients:Prospect[]=[],allSignals:Signal[]=[];
   const pageSize=200;
   try{
    for(let offset=0;;offset+=pageSize){
     const {data,error}=await supabase.from('clients').select('id,company_name,status,call_status,website').eq('company_id',companyId!).order('id').range(offset,offset+pageSize-1);
     if(!active)return;
     if(error)throw error;
     allClients.push(...(data||[]) as Prospect[]);
     if((data||[]).length<pageSize)break;
    }
    for(let start=0;start<allClients.length;start+=100){
     const ids=allClients.slice(start,start+100).map(c=>c.id);
     for(let offset=0;;offset+=pageSize){
      const {data,error}=await supabase.from('client_external_vacancies').select('id,client_id,title,location,source_url,source_domain,evidence_excerpt,status,last_verified_at,expires_at').eq('company_id',companyId!).in('client_id',ids).neq('status','removed').order('id').range(offset,offset+pageSize-1);
      if(!active)return;
      if(error)throw error;
      allSignals.push(...(data||[]) as Signal[]);
      if((data||[]).length<pageSize)break;
     }
    }
    if(active){setClients(allClients);setSignals(allSignals);setLoadedCompany(companyId);setNow(Date.now())}
   }catch(e){if(active)setError(e instanceof Error?e.message:String((e as {message?:string})?.message||'Unable to load hiring research.'))}
   finally{if(active)setLoading(false)}
  }
  void load();
  return()=>{active=false};
 },[companyId,allowed,revision]);
 const opportunities=useMemo(()=>{
  const byClient=new Map<string,Signal[]>();
  for(const signal of signals){const items=byClient.get(signal.client_id)||[];items.push(signal);byClient.set(signal.client_id,items)}
  return clients.map(client=>({client,...classifyOpportunity(client,byClient.get(client.id)||[],now)}))
   .sort((a,b)=>stages.indexOf(a.stage)-stages.indexOf(b.stage)||b.fresh.length-a.fresh.length||a.client.company_name.localeCompare(b.client.company_name));
 },[clients,signals,now]);
 const counts=useMemo(()=>Object.fromEntries(stages.map(stage=>[stage,opportunities.filter(o=>o.stage===stage).length])),[opportunities]);
 const filtered=opportunities.filter(o=>(filter==='all'||filter===o.stage)&&(!search.trim()||[o.client.company_name,...o.signals.flatMap(s=>[s.title,s.location||''])].join(' ').toLowerCase().includes(search.trim().toLowerCase())));
 const [visible,setVisible]=useState(25);
 const current=selected?opportunities.find(o=>o.client.id===selected.clientId):undefined;
 const vacancy=current?.fresh.find(s=>s.id===selected?.signalId);
 const draft=current&&vacancy?draftIntroduction(current.client,vacancy,now):null;
 async function copyDraft(){
  if(!draft)return;
  try{await navigator.clipboard.writeText('Subject: '+draft.subject+'\n\n'+draft.message);setCopyMessage('Draft copied. No message has been sent.')}
  catch{setCopyMessage('Clipboard unavailable. Select and copy the draft manually.')}
 }
 if(access.loading)return <div className="page loading">Checking workspace access…</div>;
 if(!allowed||!companyId)return <div className="page"><div className="notice">Workspace owner or manager access required.</div></div>;
 return <div className="page">
  <div className="page-actions"><div><div className="eyebrow">BUSINESS DEVELOPMENT</div><h2>Recruitment intelligence</h2><p>Turn public hiring research into an evidence-led prospecting queue.</p></div><Button variant="ghost" disabled={loading} onClick={()=>setRevision(r=>r+1)}><RefreshCw size={16}/> Refresh</Button></div>
  <div className="notice"><strong>Outreach controls</strong><p>Current vacancy evidence is not consent or outreach approval. Verify the original advert, agency restrictions, contact identity, subscriber classification and suppression status in the client workspace before contacting anyone. Research does not authorise outreach. The separate execution queue requires explicit approval and enabled server configuration before an initial email can be sent.</p></div>
  <AgnesReadiness key={companyId+'-'+revision} onReady={ready=>setReadyCompany(ready?companyId:null)}/>
  <nav aria-label="Recruitment intelligence sections" style={{display:'flex',flexWrap:'wrap',gap:8,margin:'12px 0'}}>{sections.map(s=><Button key={s.id} variant={section===s.id?undefined:'ghost'} aria-pressed={section===s.id} onClick={()=>setSection(s.id)}>{s.label}</Button>)}</nav>
  {section==='research'&&<>
  <LiveResearch key={'live-'+companyId} clients={loadedCompany===companyId?clients:[]}/>
  <BusinessEnrichment key={'enrichment-'+companyId} clients={loadedCompany===companyId?clients:[]}/>
  <ContactResearch key={'contact-'+companyId} clients={loadedCompany===companyId?clients:[]}/>
  <HiringDiscovery key={companyId} clients={loadedCompany===companyId?clients:[]} onSaved={()=>setRevision(r=>r+1)}/>
  </>}
  {error&&<div role="alert" className="alert error">{error}</div>}
  {loading?<div className="loading">Loading workspace hiring research…</div>:!error&&loadedCompany===companyId&&<>
   {section==='campaigns'&&<>
   <CampaignPlanner key={'campaign-'+companyId} clients={clients} signals={signals} now={now}/>
   <CampaignTracking key={'tracking-'+companyId} clients={clients} signals={signals}/>
   <CampaignExecution key={'execution-'+companyId} clients={clients} signals={signals}/>
   </>}
   {section==='meetings'&&<ProspectMeetings key={'meetings-'+companyId} clients={clients}/>}
   {section==='talent'&&<>
   <MostPlaceableCandidate key={'mpc-'+companyId}/>
   <TalentSourcing key={'talent-'+companyId}/>
   </>}
   {section==='opportunities'&&<>
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:12,margin:'16px 0'}}>
    {stages.map(stage=><Card key={stage}><span className="metric-label">{labels[stage]}</span><h2>{counts[stage]}</h2><Button variant="ghost" onClick={()=>{setFilter(stage);setVisible(25)}}>View queue</Button></Card>)}
   </div>
   <Card className="form-card"><div className="form-grid"><label>Search company, role or location <span style={{display:'flex',alignItems:'center',gap:8}}><Search size={16}/><input type="search" value={search} onChange={e=>{setSearch(e.target.value);setVisible(25)}} placeholder="Search opportunities"/></span></label><label>Queue<select value={filter} onChange={e=>{setFilter(e.target.value as Stage|'all');setVisible(25)}}><option value="all">All companies</option>{stages.map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></label></div><p aria-live="polite">{filtered.length} matching companies</p></Card>
   {!filtered.length&&<Card><p>No matching opportunities. Existing client records and verified public vacancies will appear here.</p><Link to="/dashboard/clients">Open clients</Link></Card>}
   <div className="cards-list">{filtered.slice(0,visible).map(o=><Card key={o.client.id}>
    <div className="card-head"><div><h3>{o.client.company_name}</h3><p>{o.fresh.length} current / {o.signals.length} recorded hiring signals</p></div><Badge tone={o.stage==='verified'?'green':o.stage==='excluded'?'neutral':'amber'}>{labels[o.stage]}</Badge></div>
    <div className="button-row"><Link to={'/dashboard/clients/'+encodeURIComponent(o.client.id)}>Open client workspace</Link>{o.stage!=='excluded'&&<a href={researchUrl(o.client.company_name)} target="_blank" rel="noopener noreferrer">Research public vacancies <ExternalLink size={13}/></a>}</div>
    {o.signals.slice().sort((a,b)=>Number(o.fresh.includes(b))-Number(o.fresh.includes(a))).map(s=>{
     const isFresh=o.fresh.includes(s),url=safeSource(s.source_url);
     return <div className="list-row" key={s.id} style={{flexWrap:'wrap',gap:12}}><div style={{flex:'1 1 260px'}}><strong>{s.title}</strong><span>{s.location||'Location not stated'} · Checked {formatDate(s.last_verified_at)} · Expires {formatDate(s.expires_at)}</span>{s.evidence_excerpt&&<small>{s.evidence_excerpt}</small>}{url&&<a href={url} target="_blank" rel="noopener noreferrer">View original source <ExternalLink size={12}/></a>}</div><Badge tone={isFresh?'green':'amber'}>{isFresh?'Current evidence':'Recheck required'}</Badge>{o.stage==='verified'&&isFresh&&<Button variant="ghost" onClick={()=>{setSelected({clientId:o.client.id,signalId:s.id});setCopyMessage('')}}>Prepare draft</Button>}</div>
    })}
   </Card>)}</div>
   {visible<filtered.length&&<Button variant="ghost" onClick={()=>setVisible(v=>v+25)}>Load more</Button>}
   {selected&&<Card className="form-card"><div className="card-head"><div><h3><BrainCircuit size={18}/> Evidence-based introduction</h3><p>Template draft, not AI-generated and not approved for sending.</p></div><Button variant="ghost" onClick={()=>setSelected(null)}>Close</Button></div>{draft?<><label>Subject<input readOnly value={draft.subject}/></label><label>Message<textarea readOnly rows={12} value={draft.message}/></label><div className="button-row"><Button onClick={copyDraft}><Copy size={15}/> Copy draft</Button><Link to={'/dashboard/clients/'+encodeURIComponent(selected.clientId)}>Review contact compliance</Link></div>{copyMessage&&<p role="status">{copyMessage}</p>}{current&&vacancy&&<AiOutreachDraft key={current.client.id+'-'+vacancy.id} client={current.client} vacancy={vacancy} agnesReady={readyCompany===companyId}/>}</>:<p>The vacancy is no longer current or this prospect is excluded. Recheck the source before drafting.</p>}</Card>}
   </>}
  </>}
 </div>
}
