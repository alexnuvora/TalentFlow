import {useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Card,Button} from './Ui';
import {sourcingChannels} from '../lib/talentSourcing.mjs';
import type {SourcingJob} from '../lib/talentSourcing.mjs';
type Job=SourcingJob&{sourcing_state:'public'|'internal'};
type Provider={provider:string;name:string;status:string};
type Pack={url:string;headline:string;message:string;action:string};
export default function TalentSourcing(){
 const [jobs,setJobs]=useState<Job[]>([]),[providers,setProviders]=useState<Provider[]>([]),[jobId,setJobId]=useState(''),[channel,setChannel]=useState('linkedin'),[pack,setPack]=useState<Pack|null>(null),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[info,setInfo]=useState('');
 const job=jobs.find(j=>j.id===jobId);
 async function request(input:Record<string,unknown>){
  const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
  const r=await fetch('/api/talent-sourcing',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify(input)});
  const result=await r.json();if(!r.ok)throw Error(result.error||'Talent sourcing failed.');return result;
 }
 async function load(){if(busy)return;setBusy(true);setError('');setInfo('');setPack(null);setJobs([]);setProviders([]);setJobId('');setLoaded(false);try{const result=await request({action:'list'});setJobs(result.jobs||[]);setProviders(result.providers||[]);setLoaded(true);setInfo(result.truncated?'Partial results: first 500 jobs and 100 providers.':'Authorised vacancy records loaded.')}catch(e){setError(e instanceof Error?e.message:'Unable to load')}finally{setBusy(false)}}
 async function prepare(){if(busy||job?.sourcing_state!=='public')return;setBusy(true);setError('');setInfo('');setPack(null);try{const result=await request({action:'pack',job_id:jobId,channel});setPack(result.pack);setInfo('Draft only. Nothing published.')}catch(e){setError(e instanceof Error?e.message:'Unable to prepare')}finally{setBusy(false)}}
 async function copy(){if(!pack)return;try{await navigator.clipboard.writeText(pack.message);setInfo('Draft copied. Nothing published.')}catch{setInfo('Clipboard unavailable; select the draft text manually.')}}
 return <Card className="form-card"><h3>External talent sourcing</h3><p>Plan sourcing through authorised channels and invite candidates to register through Vorlen’s existing application process. No third-party personal data is collected here.</p>
 <Button disabled={busy} onClick={load}>{busy?'Working…':'Load authorised vacancies and providers'}</Button>
 {error&&<p role="alert">{error}</p>}{info&&<p role="status">{info}</p>}
 {loaded&&<><h4>Candidate database providers</h4>{providers.length?providers.map(p=><div key={p.provider} className="list-row"><strong>{p.name}</strong><span>{p.status.replaceAll('_',' ')} — existing integration record, not verified live access</span></div>):<p>No candidate sourcing providers configured.</p>}
 <p>Use licensed provider accounts and authorised candidate contact routes. Provider discovery/import requires a separately configured and tested adapter.</p>
 <label>Vacancy<select disabled={busy} value={jobId} onChange={e=>{setJobId(e.target.value);setPack(null);setInfo('')}}><option value="">Select vacancy</option>{jobs.map(j=><option key={j.id} value={j.id}>{j.title} · {j.location||'Location not stated'} · {j.sourcing_state==='public'?'Published':'Internal only'}</option>)}</select></label>
 {!jobs.length&&<p>No authorised vacancies available. Approve the vacancy in the existing workflow first.</p>}
 {job?.sourcing_state==='internal'&&<p>Internal sourcing approved only. Do not advertise publicly or share an application link for this role.</p>}
 {job?.sourcing_state==='public'&&<><label>Distribution channel<select disabled={busy} value={channel} onChange={e=>{setChannel(e.target.value);setPack(null);setInfo('')}}>{sourcingChannels.map(c=><option key={c} value={c}>{c.replaceAll('_',' ')}</option>)}</select></label><Button disabled={busy} onClick={prepare}>Prepare sourcing invitation</Button></>}
 {pack&&<><label>Headline<input readOnly value={pack.headline}/></label><label>Invitation<textarea rows={7} readOnly value={pack.message}/></label><div className="button-row"><Button onClick={copy}>Copy invitation</Button><a href={pack.url} target="_blank" rel="noopener noreferrer">Check application page</a></div><p>Review publication rules and vacancy availability before posting. Channel tags are provided for the existing attribution workflow; reporting is not implemented here.</p></>}
 <Link to="/dashboard/candidates">Open existing candidate workflow</Link></>}
 </Card>
}
