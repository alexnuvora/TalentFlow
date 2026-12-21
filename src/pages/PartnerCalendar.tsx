import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {CalendarDays,RefreshCw} from 'lucide-react';
import {Badge,Button,Card} from '../components/Ui';
import {supabase} from '../lib/supabase';

const fmt=(d:string)=>new Date(d).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'});
export default function PartnerCalendar(){
 const [entries,setEntries]=useState<any[]>([]),[busy,setBusy]=useState(true),[error,setError]=useState(''),[filter,setFilter]=useState<'upcoming'|'all'|'interview'|'task'>('upcoming');
 const refresh=async()=>{setBusy(true);setError('');const{data,error:e}=await supabase.functions.invoke('partner-candidate-workspace',{body:{action:'calendar'}});if(e||data?.error){const fallback=await supabase.from('partner_tasks').select('id,title,description,due_at,status,candidate_id,job_id').not('due_at','is',null).order('due_at',{ascending:true}).limit(200);setError((data?.error||e?.message||'Interview calendar unavailable')+(fallback.error?' · Tasks also unavailable.':' · Showing your recorded tasks only.'));setEntries(fallback.error?[]:(fallback.data||[]).map((x:any)=>({...x,type:'task',when:x.due_at})));}else{
 const appointments=data.interviews||[];
 const [people,roles]=appointments.length?await Promise.all([
   supabase.from('candidates').select('id,full_name').is('erased_at',null).in('id',[...new Set(appointments.map((a:any)=>a.candidate_id))]),
   supabase.from('jobs').select('id,title').in('id',[...new Set(appointments.map((a:any)=>a.job_id).filter(Boolean))])
 ]):[{data:[]},{data:[]}];
 const meetings=appointments.map((x:any)=>({...x,type:'interview',when:x.scheduled_at,
   title:[people.data?.find(p=>p.id===x.candidate_id)?.full_name||'Candidate interview',roles.data?.find(j=>j.id===x.job_id)?.title].filter(Boolean).join(' · ')}));
 const tasks=(data.tasks||[]).filter((x:any)=>x.due_at).map((x:any)=>({...x,type:'task',when:x.due_at}));
 setEntries([...meetings,...tasks].sort((a:any,b:any)=>new Date(a.when).getTime()-new Date(b.when).getTime()));
 }setBusy(false)};
 useEffect(()=>{void refresh()},[]);
 const visible=useMemo(()=>entries.filter(e=>filter==='all'||filter==='upcoming'&&new Date(e.when).getTime()>=Date.now()&&!['cancelled','completed','done','no_show'].includes(e.status)||filter===e.type),[entries,filter]);
 const groups=useMemo(()=>{const output:Record<string,any[]>={};for(const e of visible){const k=new Date(e.when).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});(output[k]||=[]).push(e)}return Object.entries(output)},[visible]);
 return <div className="page partner-page"><div className="page-actions"><div><div className="eyebrow">MY WORKSPACE</div><h2>My Calendar</h2><p>Your assigned candidate interviews and scheduled work, based on live records. No events are created automatically by this view.</p></div><Button variant="ghost" disabled={busy} onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</Button></div>
 <div className="recruiter-hero"><div><span className="recruiter-eyebrow">MY WORKSPACE / SCHEDULE</span><h2>Every meeting, interview and follow-up in view.</h2><p>Your recruitment commitments stay linked to the candidate and vacancy. Review the next appointment, open the record and log the outcome.</p><div className="recruiter-quicklinks"><Link to="/dashboard/partner/tasks">My Tasks →</Link><Link to="/dashboard/partner/pipeline">Pipeline →</Link></div></div><div className="recruiter-hero-actions"><span className="recruiter-count">{entries.filter(e=>new Date(e.when).getTime()>=Date.now()).length}</span><span>upcoming entries</span></div></div>
 <div className="recruiter-metric-grid"><div><strong>{entries.filter(e=>e.type==='interview').length}</strong><span>Interviews</span></div><div><strong>{entries.filter(e=>e.type==='task').length}</strong><span>Scheduled tasks</span></div><div><strong>{entries.filter(e=>e.type==='interview'&&new Date(e.when).toDateString()===new Date().toDateString()).length}</strong><span>Interviews today</span></div><div><strong>{entries.filter(e=>new Date(e.when).getTime()<Date.now()&&e.status!=='done'&&e.status!=='completed').length}</strong><span>Past-due items</span></div></div>
 <div className="recruiter-filterbar"><strong>Show</strong>{(['upcoming','all','interview','task'] as const).map(key=><button type="button" key={key} aria-pressed={filter===key} className={filter===key?'active':''} onClick={()=>setFilter(key)}>{key==='upcoming'?'Upcoming':key==='all'?'All events':key==='interview'?'Interviews':'Tasks'}</button>)}</div>
 {error&&<div className="notice error" role="alert">{error}</div>}
 {busy?<Card>Loading your schedule…</Card>:groups.length?groups.map(([day,rows])=><Card key={day}><h3><CalendarDays size={17}/> {day}</h3>{rows.map((e:any)=><div className="list-row" key={e.type+'-'+e.id}><div><strong>{fmt(e.when)} · {e.title}</strong><span>{e.type==='interview'?('Interview · '+String(e.status||'scheduled').replaceAll('_',' ')):(e.description||String(e.status||'open').replaceAll('_',' '))}</span></div><div className="button-row"><Badge tone={e.type==='interview'?'blue':'neutral'}>{e.type==='interview'?'Interview':'Task'}</Badge><Link className="btn ghost" to={e.type==='interview'&&e.candidate_id?'/dashboard/partner/candidates/'+e.candidate_id+(e.job_id?'?job='+e.job_id:'')+'#interview-'+e.id:'/dashboard/partner/tasks?task='+e.id}>Open record</Link></div></div>)}</Card>):<Card><h3>No items match this view</h3><p>{filter==='upcoming'?'No upcoming entries match this view. Select All events or Tasks to see scheduled tasks outside the upcoming window.':'No calendar entries match the selected filter.'}</p><Link className="btn ghost" to="/dashboard/partner/tasks">Open My Tasks</Link></Card>}
 </div>;
}
