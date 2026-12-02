import {useState} from 'react';
import {supabase} from '../lib/supabase';
import {Card,Button} from './Ui';
import type {Prospect} from '../lib/recruitmentIntelligence.mjs';
type Company={name:string;number:string;status:string;nameMatches:boolean;source:string};
type Mailbox={address:string;category:string;authority:string;providerConfidence:number|null;sources:{url:string;lastSeen:string}[]};
export default function BusinessEnrichment({clients}:{clients:Prospect[]}){
 const [id,setId]=useState(''),[number,setNumber]=useState(''),[confirmed,setConfirmed]=useState(false),[company,setCompany]=useState<Company|null>(null),[mailboxes,setMailboxes]=useState<Mailbox[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[info,setInfo]=useState('');
 const client=clients.find(c=>c.id===id);
 function clear(){setCompany(null);setMailboxes([]);setError('');setInfo('');setConfirmed(false)}
 async function lookup(action:'company'|'mailboxes'){
  if(!client||busy)return;setBusy(true);setError('');setInfo('');if(action==='company')setCompany(null);else setMailboxes([]);
  try{const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
   const r=await fetch('/api/business-enrichment',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({action,client_id:id,company_number:number,confirmed})});
   const data=await r.json();if(!r.ok)throw Error(data.error||'Lookup failed');
   if(action==='company')setCompany(data.company);else{setMailboxes(data.mailboxes||[]);setInfo((data.mailboxes||[]).length+' source-backed mailbox leads; review required.')}
  }catch(e){setError(e instanceof Error?e.message:'Lookup failed')}finally{setBusy(false)}
 }
 return <Card className="form-card"><h3>Business enrichment</h3><p>Check a legal company record and locate recently observed generic business mailboxes. Provider confidence is an estimate, not a deliverability guarantee or permission to contact.</p>
 <label>Client<select disabled={busy} value={id} onChange={e=>{setId(e.target.value);setNumber('');clear()}}><option value="">Select a client</option>{clients.map(c=><option key={c.id} value={c.id}>{c.company_name}</option>)}</select></label>
 {client&&<><label>Companies House registration number<input disabled={busy} maxLength={8} value={number} onChange={e=>{setNumber(e.target.value);setCompany(null)}}/></label><Button disabled={busy||number.trim().length!==8} onClick={()=>lookup('company')}>Check legal company record</Button>
 {company&&<div><strong>{company.name} · {company.number}</strong><p>{company.status} · {company.nameMatches?'Name matches CRM record':'Name differs — investigate before use'}</p><a href={company.source} target="_blank" rel="noopener noreferrer">Companies House record</a><p>Name match alone does not verify website ownership.</p></div>}
 <p>Recorded website: {client.website||'Not recorded'}</p><label className="check"><input disabled={busy} type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setMailboxes([]);setInfo('')}}/><span>I independently checked the official business domain and permitted provider use.</span></label><Button disabled={busy||!confirmed||!client.website} onClick={()=>lookup('mailboxes')}>Find published business mailboxes</Button></>}
 {mailboxes.map(m=><div className="list-row" key={m.address}><div><strong>{m.address}</strong><p>{m.category} · Provider confidence: {m.providerConfidence===null?'Not available':m.providerConfidence+'%'} · Hiring authority unknown</p>{m.sources.map((s,i)=><p key={i}><a href={s.url} target="_blank" rel="noopener noreferrer">Original source</a> · Provider last observed {s.lastSeen}</p>)}</div></div>)}
 {info&&<p role="status">{info}</p>}{error&&<p role="alert">{error}</p>}
 <p>No leads are stored automatically. Check original evidence and use the separate contact research form only where permitted.</p>
 </Card>
}
