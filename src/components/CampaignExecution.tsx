import {useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Card,Button} from './Ui';
import type {Prospect,Signal} from '../lib/recruitmentIntelligence.mjs';
type Preview={recipient:string;subject:string;message:string;rendered:string};
type Result={state:string;preview?:Preview;approval_matches?:boolean;dispatch_enabled?:boolean;followup_dates?:string[];tracking_status?:string;tracking_warning?:string;delivery_status?:string};
export default function CampaignExecution({clients,signals}:{clients:Prospect[];signals:Signal[]}){
 const [client,setClient]=useState(''),[vacancy,setVacancy]=useState(''),[result,setResult]=useState<Result|null>(null),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 function reset(){setResult(null);setConfirm(false);setError('')}
 async function request(action:string,preview?:Preview){
  const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
  const r=await fetch('/api/campaign-execution',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({action,client_id:client,vacancy_id:vacancy,preview,confirmed:confirm})});
  const data=await r.json();if(!r.ok){if(data.state)setResult({state:data.state});throw Error(data.error||'Execution request failed.')}return data;
 }
 async function act(action:string){
  if(busy||!client||!vacancy)return;setBusy(true);setError('');
  try{const next=await request(action,result?.preview);setResult(next);setConfirm(false);if(action==='approve')setResult(await request('preview'))}catch(e){setConfirm(false);setError(e instanceof Error?e.message:'Execution failed. Refresh before acting.')}finally{setBusy(false)}
 }
 return <Card className="form-card"><h3>Campaign execution queue</h3><p>Initial email only. Approval is persistent and bound to the exact recipient and rendered message. Dispatch requires separate confirmation and server activation. Follow-ups remain manual reviews.</p>
 <label>Client<select disabled={busy} value={client} onChange={e=>{setClient(e.target.value);setVacancy('');reset()}}><option value="">Select client</option>{clients.map(c=><option key={c.id} value={c.id}>{c.company_name}</option>)}</select></label>
 <label>Vacancy<select disabled={busy||!client} value={vacancy} onChange={e=>{setVacancy(e.target.value);reset()}}><option value="">Select vacancy</option>{signals.filter(s=>s.client_id===client).map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
 <div className="button-row"><Button disabled={busy||!client||!vacancy} onClick={()=>act('preview')}>Refresh execution state</Button>{client&&<Link to={'/dashboard/clients/'+client}>Client compliance</Link>}</div>
 {result&&<p role="status">State: {result.state.replaceAll('_',' ')}</p>}
 {result?.preview&&<><label>To<input readOnly value={result.preview.recipient}/></label><label>Subject<input readOnly value={result.preview.subject}/></label><label>Final sender-rendered text<textarea rows={12} readOnly value={result.preview.rendered}/></label><label className="check"><input type="checkbox" disabled={busy} checked={confirm} onChange={e=>setConfirm(e.target.checked)}/><span>{result.state==='approved'?'I expressly authorise sending this exact message now.':'I reviewed the exact recipient, current vacancy, legal basis and final message and approve this draft for the queue.'}</span></label>
 {result.state==='draft'&&<Button disabled={busy||!confirm} onClick={()=>act('approve')}>Approve initial email</Button>}
 {result.state==='approved'&&<Button disabled={busy||!confirm||!result.approval_matches||!result.dispatch_enabled} onClick={()=>act('dispatch')}>Send approved initial email</Button>}
 {!result.dispatch_enabled&&<p>Live dispatch disabled in server configuration.</p>}</>}
 {result?.delivery_status&&<p>Delivery status: {result.delivery_status.replaceAll('_',' ')}.</p>}
 {result?.tracking_status&&<p>Reply tracking: {result.tracking_status}. {result.tracking_warning||'Review the linked conversation before further contact.'}</p>}
 {result?.state==='reconciliation_required'&&<p>Do not retry. Check the provider and existing delivery records before further contact.</p>}
 {!!result?.followup_dates?.length&&<p>Manual follow-up review dates: {result.followup_dates.join(' and ')}. A provider acceptance is not confirmed delivery.</p>}
 {result&&['draft','approved','reconciliation_required','sent'].includes(result.state)&&<Button variant="ghost" disabled={busy} onClick={()=>act('stop')}>Permanently stop this execution</Button>}
 {error&&<p role="alert">{error}</p>}
 </Card>
}
