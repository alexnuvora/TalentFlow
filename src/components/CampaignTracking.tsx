import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Card,Button} from './Ui';
import type {Prospect,Signal} from '../lib/recruitmentIntelligence.mjs';
type Message={id:string;subject:string;sent_at:string};
type Tracking={outbound_id:string;vacancy_id:string;stopped:boolean;created_at:string};
type State={state:string;reason:string;dates?:string[]};
export default function CampaignTracking({clients,signals}:{clients:Prospect[];signals:Signal[]}){
 const [client,setClient]=useState(''),[vacancy,setVacancy]=useState(''),[outbound,setOutbound]=useState(''),[confirmed,setConfirmed]=useState(false);
 const [messages,setMessages]=useState<Message[]>([]),[links,setLinks]=useState<Tracking[]>([]),[state,setState]=useState<State|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function request(action:string,extra:Record<string,unknown>={}){
  const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
  const r=await fetch('/api/campaign-tracking',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({action,client_id:client,...extra})});
  const data=await r.json();if(!r.ok)throw Error(data.error||'Tracking failed.');return data;
 }
 async function refresh(){if(!client||busy)return;setBusy(true);setError('');setMessages([]);setLinks([]);setState(null);try{const data=await request('list');setMessages(data.messages||[]);setLinks(data.links||[])}catch(e){setError(e instanceof Error?e.message:'Unable to load tracking')}finally{setBusy(false)}}
 async function act(action:string,id:string){if(busy||!client)return;setBusy(true);setError('');setState(null);try{const data=await request(action,{outbound_id:id,vacancy_id:vacancy,confirmed});setState(data);const updated=await request('list');setMessages(updated.messages||[]);setLinks(updated.links||[]);setConfirmed(false)}catch(e){setError(e instanceof Error?e.message:'Tracking failed')}finally{setBusy(false)}}
 useEffect(()=>{setMessages([]);setLinks([]);setOutbound('');setVacancy('');setConfirmed(false);setState(null);setError('')},[client]);
 return <Card className="form-card"><h3>Campaign tracking and reply checks</h3><p>Link an actual sent introduction to its researched vacancy. Checks inspect already-synced mailbox metadata and preserve detected stops in the CRM. This does not send, schedule or continually monitor email.</p>
 <label>Client<select disabled={busy} value={client} onChange={e=>setClient(e.target.value)}><option value="">Select a client</option>{clients.map(c=><option key={c.id} value={c.id}>{c.company_name}</option>)}</select></label>
 <div className="button-row"><Button disabled={!client||busy} onClick={refresh}>Load linked mailbox records</Button><Link to="/dashboard/inbox">Open staff inbox</Link></div>
 {client&&<div className="form-grid"><label>Original sent introduction<select disabled={busy} value={outbound} onChange={e=>{setOutbound(e.target.value);setConfirmed(false)}}><option value="">Select exact outbound message</option>{messages.map(m=><option key={m.id} value={m.id}>{m.subject} · {new Date(m.sent_at).toLocaleString('en-GB')}</option>)}</select></label><label>Researched vacancy<select disabled={busy} value={vacancy} onChange={e=>{setVacancy(e.target.value);setConfirmed(false)}}><option value="">Select vacancy</option>{signals.filter(s=>s.client_id===client).map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label><label className="check full"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>I confirmed this exact sent introduction belongs to this vacancy and client. No sending approval is granted.</span></label><Button disabled={busy||!outbound||!vacancy||!confirmed} onClick={()=>act('link',outbound)}>Link and check</Button></div>}
 {links.map(l=><div className="list-row" key={l.outbound_id}><div><strong>{signals.find(s=>s.id===l.vacancy_id)?.title||'Recorded vacancy'}</strong><span>{messages.find(m=>m.id===l.outbound_id)?.subject||'Linked sent message'} · {l.stopped?'Stopped':'Tracking linked'}</span></div><div className="button-row"><Button disabled={busy} variant="ghost" onClick={()=>act('check',l.outbound_id)}>Check inbox evidence</Button><Button disabled={busy||l.stopped} variant="ghost" onClick={()=>act('stop',l.outbound_id)}>Stop tracking</Button></div></div>)}
 {state&&<div role="status"><strong>{state.state.replaceAll('_',' ')}</strong><p>{state.reason}</p>{state.dates&&<p>Review targets based on actual send date: {state.dates.join(' and ')}.</p>}</div>}
 {error&&<p role="alert">{error}</p>}
 </Card>
}
