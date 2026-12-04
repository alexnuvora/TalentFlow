import {useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Card,Button} from '../components/Ui';
import {parseDiscovery,normaliseCompany,searchLink} from '../lib/hiringDiscovery.mjs';
import type {Discovery} from '../lib/hiringDiscovery.mjs';
import type {Prospect} from '../lib/recruitmentIntelligence.mjs';

type BoardCandidate={id:string;provider:string;board_token:string;source_url:string;first_seen_at:string;last_seen_at:string};
type QueueItem={id:string;employer_name:string;title:string;location:string;source_url:string;evidence_excerpt:string;first_seen_at:string;last_seen_at:string;fresh:boolean};
export default function HiringDiscovery({clients,onSaved}:{clients:Prospect[];onSaved:()=>void}){
 const [role,setRole]=useState(''),[location,setLocation]=useState('Greater Manchester');
 const [raw,setRaw]=useState(''),[rows,setRows]=useState<Discovery[]>([]),[issues,setIssues]=useState<string[]>([]);
 const [selected,setSelected]=useState<number|null>(null),[clientId,setClientId]=useState(''),[confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const [queue,setQueue]=useState<QueueItem[]>([]),[queueLoaded,setQueueLoaded]=useState(false),[queueMore,setQueueMore]=useState(false),[queueError,setQueueError]=useState(''),[queued,setQueued]=useState<QueueItem|null>(null);
 const [boards,setBoards]=useState<BoardCandidate[]>([]),[boardsLoaded,setBoardsLoaded]=useState(false),[boardsMore,setBoardsMore]=useState(false),[boardsError,setBoardsError]=useState('');
 const record=selected===null?null:rows[selected];
 async function refreshBoards(){
  setBusy(true);setBoardsError('');setBoardsLoaded(false);setBoards([]);setBoardsMore(false);
  try{const data=await queueRequest('list-boards');setBoards(data.rows||[]);setBoardsMore(data.more===true);setBoardsLoaded(true)}catch(e){setBoardsError(e instanceof Error?e.message:'Employer board queue unavailable.')}finally{setBusy(false)}
 }
 async function dismissBoard(b:BoardCandidate){
  if(!window.confirm('Dismiss this unverified board suggestion? It will not reopen automatically.'))return;
  setBusy(true);setBoardsError('');
  try{await queueRequest('dismiss-board',{id:b.id,last_seen_at:b.last_seen_at});setBoards(items=>items.filter(x=>x.id!==b.id))}catch(e){setBoardsError(e instanceof Error?e.message:'Could not dismiss board.')}finally{setBusy(false)}
 }
 async function queueRequest(action:string,extra:Record<string,unknown>={}){
  const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
  const r=await fetch('/api/discovery-inbox',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({action,...extra})});
  const data=await r.json();if(!r.ok)throw Error(data.error||'Discovery queue unavailable.');return data;
 }
 async function refreshQueue(){
  setBusy(true);setQueueError('');setQueueLoaded(false);setQueue([]);setQueued(null);setSelected(null);setConfirmed(false);setRows([]);setRaw('');setIssues([]);setClientId('');
  try{const data=await queueRequest('list');setQueue(data.rows||[]);setQueueMore(data.more===true);setQueueLoaded(true)}catch(e){setQueueError(e instanceof Error?e.message:'Queue unavailable.')}finally{setBusy(false)}
 }
 function selectQueue(q:QueueItem){
  const item={company_name:q.employer_name,title:q.title,location:q.location,source_url:q.source_url,evidence_excerpt:q.evidence_excerpt};
  setRaw(JSON.stringify([item],null,2));setRows([item]);setSelected(0);setQueued(q);setConfirmed(false);setClientId('');setError('');setMessage('');setIssues([]);
 }
 async function dismissQueue(q:QueueItem){
  if(!window.confirm('Dismiss this discovery? Future observations will not reopen it automatically.'))return;
  setBusy(true);setQueueError('');
  try{await queueRequest('dismiss',{id:q.id,last_seen_at:q.last_seen_at});setQueue(items=>items.filter(x=>x.id!==q.id));if(queued?.id===q.id){setQueued(null);setRows([]);setRaw('');setSelected(null);setConfirmed(false);setClientId('')}}catch(e){setQueueError(e instanceof Error?e.message:'Could not dismiss.')}finally{setBusy(false)}
 }
 const matches=record?clients.filter(c=>normaliseCompany(c.company_name)===normaliseCompany(record.company_name)):[];
 function review(input=raw){setQueued(null);setSelected(null);setClientId('');setConfirmed(false);setError('');setMessage('');setRows([]);setIssues([]);try{const p=parseDiscovery(input);setRows(p.results);setIssues(p.issues)}catch(e){setError(e instanceof Error?e.message:'Invalid import')}}
 async function loadReviewBatch(file:File){
  setBusy(true);setQueued(null);setSelected(null);setRows([]);setIssues([]);setRaw('');setError('');setMessage('');setConfirmed(false);setClientId('');
  try{
   if(file.size>250000||!file.name.toLowerCase().endsWith('.json'))throw Error('Select a review JSON file under 250 KB.');
   const input=await file.text();setRaw(input);review(input);
  }catch(e){setError(e instanceof Error?e.message:'Could not read review batch.')}finally{setBusy(false)}
 }
 async function save(){
  if(!record||!confirmed||!clientId||busy)return;
  setBusy(true);setError('');setMessage('');
  try{
   const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
   const r=await fetch('/api/hiring-discovery',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({record,client_id:clientId,confirmed:true,...(queued?{queue_id:queued.id,last_seen_at:queued.last_seen_at}:{})})});
   const result=await r.json();if(!r.ok||!result.id)throw Error(result.error||'Could not save evidence.');
   if(queued&&result.queue_acknowledged===true)setQueue(items=>items.filter(q=>q.id!==queued.id));setQueued(null);setRows(previous=>previous.filter((_,i)=>i!==selected));setSelected(null);setConfirmed(false);setClientId('');setMessage(result.queue_warning||'Reviewed vacancy saved. No outreach started.');onSaved();
  }catch(e){setError(e instanceof Error?e.message:'Save failed')}finally{setBusy(false)}
 }
 return <Card className="form-card">
  <h3>Discover hiring opportunities</h3><p>Search public employer adverts, or import research from a source licensed for recruitment prospecting. Imported records are unverified until individually reviewed.</p>
  <div className="form-grid"><label>Role or sector<input value={role} onChange={e=>setRole(e.target.value)} placeholder="Electrical design engineer"/></label><label>Location<input value={location} onChange={e=>setLocation(e.target.value)}/></label></div>
  {role.trim()&&<a href={searchLink(role,location)} target="_blank" rel="noopener noreferrer">Search public vacancies</a>}
  <h3>Potential employer job boards</h3><p>Search-discovered board identifiers, not verified employers or current vacancies. Confirm the legal company identity, ownership of the board, and commercial reuse permission before onboarding a feed. No automatic approval, company creation or outreach occurs.</p>
  <Button variant="ghost" disabled={busy} onClick={()=>void refreshBoards()}>Refresh employer board suggestions</Button>
  {boardsError&&<p role="alert" className="alert error">{boardsError}</p>}{boardsLoaded&&boards.length===0&&<p>No pending board suggestions.</p>}
  {boardsMore&&<p>Showing the latest 100 pending board suggestions.</p>}
  {boards.map(b=><div key={b.id} className="list-row" style={{flexWrap:'wrap'}}><div><strong>{b.board_token}</strong><p>{b.provider} · Unverified board identifier · Seen {new Date(b.last_seen_at).toLocaleString('en-GB')}</p><a href={b.source_url} target="_blank" rel="noopener noreferrer">Inspect original job-board link</a></div><Button variant="ghost" disabled={busy} onClick={()=>void dismissBoard(b)}>Dismiss</Button></div>)}
  <h3>Automated hiring discovery inbox</h3><p>Unverified observations from approved employer feeds. A possible CRM name match is not verified company identity. No new clients or outreach are created automatically.</p>
  <Button variant="ghost" disabled={busy} onClick={()=>void refreshQueue()}>Refresh discovery inbox</Button>
  {queueError&&<p role="alert" className="alert error">{queueError}</p>}
  {queueLoaded&&queue.length===0&&<p>No pending discoveries.</p>}
  {queueMore&&<p>Showing the latest 100 pending observations. Review or dismiss these before loading older records.</p>}
  {queue.map(q=><div key={q.id} className="list-row" style={{flexWrap:'wrap'}}><div><strong>{q.employer_name} · {q.title}</strong><p>{q.location||'Location not stated'} · {clients.some(c=>normaliseCompany(c.company_name)===normaliseCompany(q.employer_name))?'Possible CRM match':'No match in loaded CRM records — possible new employer'}</p><p>Observed {new Date(q.last_seen_at).toLocaleString('en-GB')} · {q.fresh?'Unverified':'Stale — new observation required'}</p><a href={q.source_url} target="_blank" rel="noopener noreferrer">Inspect source</a></div><Button variant="ghost" disabled={busy||!q.fresh} onClick={()=>selectQueue(q)}>Review discovery</Button><Button variant="ghost" disabled={busy} onClick={()=>void dismissQueue(q)}>Dismiss</Button></div>)}
  <p>Scheduled employer-feed collections produce review JSON batches. Upload a review file or paste its contents below; every vacancy still needs independent verification before saving.</p>
  <label>Upload a hiring discovery review batch<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void loadReviewBatch(f)}}/></label>
  <label>Import vacancy JSON<textarea disabled={busy||!!queued} value={raw} onChange={e=>setRaw(e.target.value)} rows={5} placeholder={'[{"company_name":"Example Ltd","title":"Engineer","location":"Manchester","source_url":"https://example.com/careers/engineer","evidence_excerpt":"Public advert for an engineer"}]'}/></label>
  <Button disabled={busy||!!queued||!raw.trim()} onClick={()=>review()}>Validate and review import</Button>
  {error&&<p role="alert" className="alert error">{error}</p>}{message&&<p role="status">{message}</p>}
  {issues.map((issue,i)=><p key={i}>{issue}</p>)}
  {rows.map((r,i)=><div key={i} className="list-row" style={{flexWrap:'wrap'}}><div><strong>{r.company_name} · {r.title}</strong><span>{r.location||'Location not stated'}</span><a href={r.source_url} target="_blank" rel="noopener noreferrer">Inspect original source</a></div><Button disabled={busy} variant="ghost" onClick={()=>{setSelected(i);setClientId('');setConfirmed(false);setMessage('');setError('')}}>Review evidence</Button></div>)}
  {queued&&<Button variant="ghost" disabled={busy} onClick={()=>{setQueued(null);setRows([]);setSelected(null);setRaw('');setConfirmed(false);setClientId('')}}>Cancel queue review</Button>}
  {record&&<div className="form-grid"><div className="full"><strong>{record.company_name}: {record.title}</strong><p>{record.evidence_excerpt}</p><a href={record.source_url} target="_blank" rel="noopener noreferrer">Open source before confirming</a></div>
  {matches.length?<><label>Existing matching client<select disabled={busy} value={clientId} onChange={e=>{setClientId(e.target.value);setConfirmed(false)}}><option value="">Select verified identity</option>{matches.map(c=><option key={c.id} value={c.id}>{c.company_name} ({c.id.slice(0,8)})</option>)}</select></label><label className="check full"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>I checked the original advert, employer identity, current availability and permission to use this evidence. It is not contact consent.</span></label><Button disabled={busy||!confirmed||!clientId} onClick={save}>{busy?'Saving…':'Save reviewed vacancy'}</Button></>:<div className="full"><p>No exact company-name match. Create or verify the prospect in Clients before saving its vacancy. Do not create a duplicate.</p><Link to="/dashboard/clients" target="_blank">Open clients in a new tab</Link><Button variant="ghost" onClick={onSaved}>Refresh client records</Button></div>}
  </div>}
 </Card>
}
