import {useWorkspaceAccess} from '../lib/access';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {RefreshCw,Handshake,ShieldCheck} from 'lucide-react';
import {Badge,Button,Card} from '../components/Ui';
import {supabase} from '../lib/supabase';
const isRequest=(x:any)=>['handoff','application'].includes(x.kind)||['pipe:review:','pipe:submission-revise:','pipe:submission-wait:','pipe:official-wait:','submission:feedback:','submission:wait:','submission:interview:'].some(prefix=>String(x.key||'').startsWith(prefix));
export default function PartnerRequests(){
 const access=useWorkspaceAccess();
 const [actions,setActions]=useState<any[]>([]),[waiting,setWaiting]=useState<any[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 async function load(){setLoading(true);setError('');const{data,error:e}=await supabase.functions.invoke('partner-work-queue',{body:{}});if(e||data?.error){setError(data?.error||e?.message||'Unable to load partner requests');setActions([]);setWaiting([])}else{setActions((data?.actions||[]).filter(isRequest));setWaiting((data?.waiting||[]).filter(isRequest))}setLoading(false)}
 useEffect(()=>{void load()},[]);
 const renderRow=(r:any,i:number)=><div className="list-row" key={r.key||i}><div><strong>{r.title}</strong><span>{r.detail||'Review the linked recruitment record.'}</span>{r.job_name&&<small>Vacancy: {r.job_name}</small>}<small>Next owner: {r.blocked?'Vorlen management or client (confirm in linked record)':'You'} · {r.due_at?'Due '+new Date(r.due_at).toLocaleString('en-GB'):'No confirmed deadline'} · {r.due_at&&new Date(r.due_at).getTime()<Date.now()?'Past due':'No verified SLA recorded'}</small></div><div className="button-row"><Badge tone={r.priority==='urgent'?'red':r.priority==='high'?'amber':'neutral'}>{r.blocked?'Waiting':r.priority||'Review'}</Badge><Link className="btn ghost" to={r.route||'/dashboard/partner/tasks'}>{r.action_label||'Open record'}</Link></div></div>;
 return <div className="page partner-page"><div className="page-actions"><div><div className="eyebrow">PARTNER NETWORK</div><h2>Partner Requests & Handoffs</h2><p>Authorised candidate submissions, approvals and handovers needing attention from you or Vorlen.</p></div><Button variant="ghost" onClick={()=>void load()} disabled={loading}><RefreshCw size={15}/> Refresh</Button></div>
 {loading?<Card>Loading request counts…</Card>:error?null:<>
 <div className="section-jumps">{(access.partnerCanSourceCandidates||access.partnerCanCloseClients)&&<Link to="/dashboard/partner/applications">Candidate submissions →</Link>}<Link to="/dashboard/partner/chat">Discuss with Vorlen →</Link></div>
 <div className="recruiter-metric-grid"><div><strong>{actions.length}</strong><span>Action required</span></div><div><strong>{waiting.length}</strong><span>Awaiting response</span></div><div><strong>{actions.filter(x=>x.priority==='urgent').length}</strong><span>Urgent</span></div><div><strong>{actions.filter(x=>x.kind==='handoff').length+waiting.filter(x=>x.kind==='handoff').length}</strong><span>Commercial handovers</span></div></div>
 </>}
 {error&&<div className="notice error" role="alert">{error}</div>}
 {loading?<Card>Loading requests…</Card>:<><Card><h3><Handshake size={17}/> Your next actions ({actions.length})</h3>{actions.length?actions.map(renderRow):<p className="muted">No partner-related requests currently need action from you. To start a workflow, open Candidate Submissions or Commercial Handoffs.</p>}</Card><Card><h3><ShieldCheck size={17}/> Awaiting management or client ({waiting.length})</h3>{waiting.length?waiting.map(renderRow):<p className="muted">No partner requests are currently waiting for another party.</p>}</Card></>}
 <Card><h3>Other specialist requests</h3><p>Candidate privacy, data-access, rectification and erasure requests are handled separately under strict data-rights controls. They are not recruitment partner approvals.</p><Link className="btn ghost" to="/dashboard/candidate-requests">Open candidate privacy requests</Link></Card></div>;
}
