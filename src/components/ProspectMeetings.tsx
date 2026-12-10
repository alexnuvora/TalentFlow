import {useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Card,Button} from './Ui';
import type {Prospect} from '../lib/recruitmentIntelligence.mjs';
type Outcome={id:string;kind:string;at:string;evidence:string;start?:string;end?:string;mode?:string};
const labels:Record<string,string>={interested:'Interested reply',meeting_proposed:'Meeting proposed',meeting_confirmed:'Meeting confirmed',meeting_cancelled:'Meeting cancelled',meeting_completed:'Meeting completed',declined:'Declined'};
const metrics:Record<string,string>={approved_clients:'Approved clients',provider_accepted_clients:'Provider-accepted clients',engaged_clients:'Recorded interested / engaged clients',ever_confirmed_meeting_clients:'Ever confirmed meeting',completed_meeting_clients:'Completed meeting',clients_with_terms:'Clients with accepted terms'};
const uk=(date:string)=>new Date(date).toLocaleString('en-GB',{timeZone:'Europe/London'});
export default function ProspectMeetings({clients}:{clients:Prospect[]}){
 const [id,setId]=useState(''),[kind,setKind]=useState('interested'),[start,setStart]=useState(''),[duration,setDuration]=useState('30'),[mode,setMode]=useState('video'),[evidence,setEvidence]=useState(''),[confirmed,setConfirmed]=useState(false),[agreed,setAgreed]=useState(false);
 const [latest,setLatest]=useState<Outcome|null>(null),[meeting,setMeeting]=useState<Outcome|null>(null),[history,setHistory]=useState<Outcome[]>([]),[report,setReport]=useState<Record<string,number>|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[info,setInfo]=useState('');
 const scheduled=['meeting_proposed','meeting_confirmed'].includes(kind);
 async function request(action:string,extra:Record<string,unknown>={}){
  const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
  const r=await fetch('/api/prospect-meetings',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({action,client_id:id,...extra})});const data=await r.json();if(!r.ok)throw Error(data.error||'Request failed');return data;
 }
 async function load(){const data=await request('history');setLatest(data.latest||null);setMeeting(data.meeting||null);setHistory(data.history||[])}
 async function run(action:string){if(busy)return;setBusy(true);setError('');setInfo('');try{
  if(action==='history')await load();
  else if(action==='summary'){setReport(null);const d=await request('summary');setReport(d.metrics)}
  else if(action==='record'){await request('record',{kind,start,duration:Number(duration),mode,evidence,confirmed,agreed});setEvidence('');setConfirmed(false);setAgreed(false);setInfo('Outcome recorded. No invitation sent.');await load()}
  else if(action==='calendar'){const d=await request('calendar');const url=URL.createObjectURL(new Blob([d.calendar],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=d.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setInfo('Calendar copy exported; no invitation sent.')}
 }catch(e){setError(e instanceof Error?e.message:'Request failed')}finally{setBusy(false)}}
 function change(){setConfirmed(false);setAgreed(false)}
 return <Card className="form-card"><h3>Prospect responses and employer meetings</h3><p>Record evidenced responses and mutually agreed meetings. This is an internal CRM record, not a live calendar reservation or invitation service. Check your calendar and the employer’s availability independently.</p>
 <label>Client<select disabled={busy} value={id} onChange={e=>{setId(e.target.value);setLatest(null);setMeeting(null);setHistory([]);setEvidence('');change();setError('');setInfo('')}}><option value="">Select client</option>{clients.map(c=><option key={c.id} value={c.id}>{c.company_name}</option>)}</select></label>
 {id&&<><div className="button-row"><Button disabled={busy} variant="ghost" onClick={()=>run('history')}>Load response history</Button><Link to={'/dashboard/clients/'+id}>Client record and compliance</Link></div>
 {latest&&<p>Latest: {labels[latest.kind]}{latest.start?' · '+uk(latest.start):''}{latest.end?' – '+uk(latest.end):''} UK time.</p>}
 {meeting&&<p>Meeting status: {labels[meeting.kind]}{meeting.start?' · '+uk(meeting.start):''} UK time.</p>}
 {meeting?.kind==='meeting_confirmed'&&<Button disabled={busy} variant="ghost" onClick={()=>run('calendar')}>Export calendar copy (.ics)</Button>}
 <div className="form-grid"><label>Outcome<select disabled={busy} value={kind} onChange={e=>{setKind(e.target.value);change()}}>{Object.entries(labels).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label>
 {scheduled&&<><label>Meeting time (UK)<input disabled={busy} type="datetime-local" value={start} onChange={e=>{setStart(e.target.value);change()}}/></label><label>Duration (minutes)<select disabled={busy} value={duration} onChange={e=>{setDuration(e.target.value);change()}}>{[15,30,45,60].map(n=><option key={n} value={n}>{n}</option>)}</select></label><label>Format<select disabled={busy} value={mode} onChange={e=>{setMode(e.target.value);change()}}><option value="video">Video</option><option value="phone">Telephone</option><option value="in_person">In person</option></select></label></>}
 <label className="full">Evidence of response or agreement<textarea disabled={busy} rows={3} value={evidence} maxLength={1000} onChange={e=>{setEvidence(e.target.value);change()}} placeholder="Record the date and source of the actual response; avoid unnecessary personal information."/></label>
 {kind==='meeting_confirmed'&&<label className="check full"><input disabled={busy} type="checkbox" checked={agreed} onChange={e=>{setAgreed(e.target.checked);setConfirmed(false)}}/><span>Employer agreed to the exact time and format; I checked calendar availability.</span></label>}
 <label className="check full"><input disabled={busy} type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>I reviewed the evidence and confirm this is accurate.</span></label><Button disabled={busy||!confirmed||evidence.trim().length<20||scheduled&&!start||kind==='meeting_confirmed'&&!agreed} onClick={()=>run('record')}>Record outcome</Button></div>
 {history.length>0&&<details><summary>Recent response history</summary>{history.map(h=><div className="list-row" key={h.id}><div><strong>{labels[h.kind]||h.kind}</strong><span>{uk(h.at)}{h.start?' · Meeting '+uk(h.start):''}</span><p>{h.evidence}</p></div></div>)}</details>}</>}
 <p>A declined response is not automatically a global suppression. Record opt-outs in existing CRM compliance controls and stop relevant campaigns separately.</p>
 <h3>Conversion overview</h3><p>All-time unique client counts. Engagement and meetings are recorded outcomes for clients with provider-accepted execution records; they do not establish campaign causation. Terms may predate outreach.</p>
 <Button disabled={busy} onClick={()=>run('summary')}>Refresh conversion overview</Button>
 {report&&<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(145px,1fr))',gap:12}}>{Object.entries(metrics).map(([k,label])=><div key={k}><span>{label}</span><h2>{report[k]??0}</h2></div>)}</div>}
 {info&&<p role="status">{info}</p>}{error&&<p role="alert">{error}</p>}
 </Card>
}
