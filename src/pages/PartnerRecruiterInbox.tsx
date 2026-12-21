import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {RefreshCw,Search} from 'lucide-react';
import {Badge,Button,Card} from '../components/Ui';
import {supabase} from '../lib/supabase';
const date=(v:string)=>new Date(v).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'});
const kindLabel=(v:string)=>String(v||'note').replaceAll('_',' ');
export default function PartnerRecruiterInbox(){
 const [rows,setRows]=useState<any[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState(''),[filter,setFilter]=useState('all');
 async function load(){setLoading(true);setError('');const{data,error:e}=await supabase.functions.invoke('partner-candidate-workspace',{body:{action:'communication_feed'}});if(e||data?.error){setError(data?.error||e?.message||'Could not load candidate communications');setRows([])}else setRows(data?.events||[]);setLoading(false)}
 useEffect(()=>{void load()},[]);
 const outreach=rows.filter(x=>['phone','email','sms','linkedin'].includes(String(x.channel||'').toLowerCase())&&String(x.direction||'').toLowerCase()==='outbound');
 const replies=rows.filter(x=>['phone','email','sms','linkedin'].includes(String(x.channel||'').toLowerCase())&&String(x.direction||'').toLowerCase()==='inbound');
 const filtered=useMemo(()=>rows.filter(x=>(filter==='all'||filter===x.channel)&&[x.candidate_name,x.subject,x.summary,x.channel].some(v=>String(v||'').toLowerCase().includes(query.toLowerCase()))),[rows,query,filter]);
 return <div className="page partner-page"><div className="page-actions"><div><div className="eyebrow">RECRUITER COMMUNICATIONS</div><h2>Candidate activity</h2><p>Review recorded calls, emails and notes. Logging an interaction does not send a message.</p></div><Button disabled={loading} variant="ghost" onClick={()=>void load()}><RefreshCw size={15}/> Refresh</Button></div>
 {loading?<Card>Loading verified activity totals…</Card>:error?null:<>
 <div className="section-jumps"><Link to="/dashboard/partner/chat">Partner messages →</Link><Link to="/dashboard/partner/tasks">Due follow-ups →</Link><Link to="/dashboard/partner/candidates">Open candidate records →</Link></div>
 <div className="recruiter-metric-grid"><div><strong>{rows.length}</strong><span>All activity (includes internal updates)</span></div><div><strong>{outreach.filter(x=>x.channel==='phone').length}</strong><span>Outbound calls logged</span></div><div><strong>{outreach.filter(x=>x.channel==='email').length}</strong><span>Outbound emails logged</span></div><div><strong>{new Set(outreach.map(x=>x.candidate_id)).size}</strong><span>Candidates with outbound activity logged</span></div></div>
 </>}
 <Card><div className="card-head"><div><h3>Candidate communication history</h3><p>Most recent interactions first. Search names or conversation notes.</p></div></div><div className="toolbar"><div className="search"><Search size={15}/><input aria-label="Search candidate communications" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search candidate or conversation…"/></div><select aria-label="Filter communication channel" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All channels</option><option value="phone">Calls</option><option value="email">Emails</option><option value="sms">SMS</option><option value="linkedin">LinkedIn</option><option value="internal">Internal notes</option><option value="meeting">Meetings</option></select></div>
 {error&&<div className="notice error" role="alert">{error}</div>}
 {loading?<p>Loading candidate conversations…</p>:filtered.length?filtered.map(e=><div className="list-row" key={e.id}><div><strong>{e.candidate_name||'Candidate'} · {e.subject||kindLabel(e.event_type)}</strong><span>{e.summary}</span><small>{date(e.occurred_at)} · {kindLabel(e.channel)} · {kindLabel(e.direction)}</small></div><div className="button-row"><Badge tone="neutral">{kindLabel(e.channel)}</Badge><Link className="btn ghost" to={'/dashboard/partner/candidates/'+e.candidate_id}>Open candidate</Link></div></div>):<div className="empty"><p>{rows.length?'No conversations match these filters.':'No candidate interactions have been recorded yet.'}</p><Link className="btn ghost" to="/dashboard/partner/candidates">View candidates</Link></div>}
 </Card></div>;
}
