import {useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Card,Button} from '../components/Ui';
import {parseDiscovery,normaliseCompany,searchLink} from '../lib/hiringDiscovery.mjs';
import type {Discovery} from '../lib/hiringDiscovery.mjs';
import type {Prospect} from '../lib/recruitmentIntelligence.mjs';

export default function HiringDiscovery({clients,onSaved}:{clients:Prospect[];onSaved:()=>void}){
 const [role,setRole]=useState(''),[location,setLocation]=useState('Greater Manchester');
 const [raw,setRaw]=useState(''),[rows,setRows]=useState<Discovery[]>([]),[issues,setIssues]=useState<string[]>([]);
 const [selected,setSelected]=useState<number|null>(null),[clientId,setClientId]=useState(''),[confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const record=selected===null?null:rows[selected];
 const matches=record?clients.filter(c=>normaliseCompany(c.company_name)===normaliseCompany(record.company_name)):[];
 function review(input=raw){setSelected(null);setClientId('');setConfirmed(false);setError('');setMessage('');setRows([]);setIssues([]);try{const p=parseDiscovery(input);setRows(p.results);setIssues(p.issues)}catch(e){setError(e instanceof Error?e.message:'Invalid import')}}
 async function loadReviewBatch(file:File){
  setBusy(true);setSelected(null);setRows([]);setIssues([]);setRaw('');setError('');setMessage('');setConfirmed(false);setClientId('');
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
   const r=await fetch('/api/hiring-discovery',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({record,client_id:clientId,confirmed:true})});
   const result=await r.json();if(!r.ok||!result.id)throw Error(result.error||'Could not save evidence.');
   setRows(previous=>previous.filter((_,i)=>i!==selected));setSelected(null);setConfirmed(false);setClientId('');setMessage('Reviewed vacancy saved. No outreach started.');onSaved();
  }catch(e){setError(e instanceof Error?e.message:'Save failed')}finally{setBusy(false)}
 }
 return <Card className="form-card">
  <h3>Discover hiring opportunities</h3><p>Search public employer adverts, or import research from a source licensed for recruitment prospecting. Imported records are unverified until individually reviewed.</p>
  <div className="form-grid"><label>Role or sector<input value={role} onChange={e=>setRole(e.target.value)} placeholder="Electrical design engineer"/></label><label>Location<input value={location} onChange={e=>setLocation(e.target.value)}/></label></div>
  {role.trim()&&<a href={searchLink(role,location)} target="_blank" rel="noopener noreferrer">Search public vacancies</a>}
  <p>Scheduled employer-feed collections produce review JSON batches. Upload a review file or paste its contents below; every vacancy still needs independent verification before saving.</p>
  <label>Upload a hiring discovery review batch<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void loadReviewBatch(f)}}/></label>
  <label>Import vacancy JSON<textarea disabled={busy} value={raw} onChange={e=>setRaw(e.target.value)} rows={5} placeholder={'[{"company_name":"Example Ltd","title":"Engineer","location":"Manchester","source_url":"https://example.com/careers/engineer","evidence_excerpt":"Public advert for an engineer"}]'}/></label>
  <Button disabled={busy||!raw.trim()} onClick={()=>review()}>Validate and review import</Button>
  {error&&<p role="alert" className="alert error">{error}</p>}{message&&<p role="status">{message}</p>}
  {issues.map((issue,i)=><p key={i}>{issue}</p>)}
  {rows.map((r,i)=><div key={i} className="list-row" style={{flexWrap:'wrap'}}><div><strong>{r.company_name} · {r.title}</strong><span>{r.location||'Location not stated'}</span><a href={r.source_url} target="_blank" rel="noopener noreferrer">Inspect original source</a></div><Button disabled={busy} variant="ghost" onClick={()=>{setSelected(i);setClientId('');setConfirmed(false);setMessage('');setError('')}}>Review evidence</Button></div>)}
  {record&&<div className="form-grid"><div className="full"><strong>{record.company_name}: {record.title}</strong><p>{record.evidence_excerpt}</p><a href={record.source_url} target="_blank" rel="noopener noreferrer">Open source before confirming</a></div>
  {matches.length?<><label>Existing matching client<select disabled={busy} value={clientId} onChange={e=>{setClientId(e.target.value);setConfirmed(false)}}><option value="">Select verified identity</option>{matches.map(c=><option key={c.id} value={c.id}>{c.company_name} ({c.id.slice(0,8)})</option>)}</select></label><label className="check full"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>I checked the original advert, employer identity, current availability and permission to use this evidence. It is not contact consent.</span></label><Button disabled={busy||!confirmed||!clientId} onClick={save}>{busy?'Saving…':'Save reviewed vacancy'}</Button></>:<div className="full"><p>No exact company-name match. Create or verify the prospect in Clients before saving its vacancy. Do not create a duplicate.</p><Link to="/dashboard/clients" target="_blank">Open clients in a new tab</Link><Button variant="ghost" onClick={onSaved}>Refresh client records</Button></div>}
  </div>}
 </Card>
}
