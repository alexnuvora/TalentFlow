import {useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Card,Button} from './Ui';
import type {Prospect,Signal} from '../lib/recruitmentIntelligence.mjs';
import {classifyOpportunity} from '../lib/recruitmentIntelligence.mjs';
import {campaignPlan,londonDate,reviewGate} from '../lib/campaignPlan.mjs';
import type {CampaignPlan} from '../lib/campaignPlan.mjs';

export default function CampaignPlanner({clients,signals,now}:{clients:Prospect[];signals:Signal[];now:number}){
 const [name,setName]=useState(''),[start,setStart]=useState(()=>londonDate()),[selected,setSelected]=useState<Record<string,string>>({});
 const [query,setQuery]=useState(''),[plan,setPlan]=useState<CampaignPlan|null>(null),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState('');
 const candidates=useMemo(()=>clients.map(client=>({client,opportunity:classifyOpportunity(client,signals.filter(s=>s.client_id===client.id),now)})).filter(x=>x.opportunity.stage==='verified'),[clients,signals,now]);
 const visible=candidates.filter(x=>x.client.company_name.toLowerCase().includes(query.toLowerCase()));
 const count=Object.keys(selected).length;
 function invalidate(){setPlan(null);setConfirmed(false);setSaved('');setError('')}
 function choose(clientId:string,vacancyId:string){invalidate();setSelected(s=>{const next={...s};if(!vacancyId)delete next[clientId];else if(next[clientId]||Object.keys(next).length<25)next[clientId]=vacancyId;return next})}
 function preview(){invalidate();try{setPlan(campaignPlan(name,start,Object.entries(selected).map(([clientId,vacancyId])=>({client:clients.find(c=>c.id===clientId)!,vacancy:signals.find(s=>s.id===vacancyId)!})),Date.now()))}catch(e){setError(e instanceof Error?e.message:'Unable to plan campaign')}}
 async function save(){
  if(!plan||!confirmed||busy)return;
  setBusy(true);setError('');
  try{
   const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
   const r=await fetch('/api/campaign-plan',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({name:plan.name,start:plan.start,targets:plan.entries.map(e=>({client_id:e.client_id,vacancy_id:e.vacancy_id})),confirmed:true})});
   const data=await r.json();if(!r.ok||!data.plan_id)throw Error(data.error||'Save failed.');
   setSaved('Saved '+data.companies+' CRM research plans. Reference: '+data.plan_id+'. No emails scheduled or sent.');setConfirmed(false);
  }catch(e){setError(e instanceof Error?e.message:'Save failed')}finally{setBusy(false)}
 }
 const [flags,setFlags]=useState({replyReceived:false,optOut:false,deliveryFailure:false,clientExcluded:false,vacancyCurrent:false,complianceConfirmed:false,inboxChecked:false});
 const gate=reviewGate(flags);
 return <Card className="form-card"><h3>Campaign planning</h3><p>Prepare a draft introduction and two follow-up review dates for up to 25 hiring companies. This does not enrol recipients or schedule sending.</p>
 <div className="form-grid"><label>Campaign name<input disabled={busy} value={name} maxLength={100} onChange={e=>{setName(e.target.value);invalidate()}}/></label><label>Initial review date (UK)<input disabled={busy} type="date" min={londonDate(now)} value={start} onChange={e=>{setStart(e.target.value);invalidate()}}/></label><label>Filter companies<input value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
 <p>{count} of 25 selected · {visible.length} matching companies with current evidence</p>
 <div style={{maxHeight:360,overflow:'auto'}}>{visible.map(({client,opportunity})=><label key={client.id}>{client.company_name}<select disabled={busy||count>=25&&!selected[client.id]} value={selected[client.id]||''} onChange={e=>choose(client.id,e.target.value)}><option value="">Not selected</option>{opportunity.fresh.map(v=><option key={v.id} value={v.id}>{v.title} · {v.location||'Location not recorded'}</option>)}</select></label>)}</div>
 <div className="button-row"><Button disabled={busy||!name.trim()||!count} onClick={preview}>Preview draft campaign</Button><Button variant="ghost" disabled={busy} onClick={()=>{setSelected({});invalidate()}}>Clear selection</Button></div>
 {error&&<p role="alert">{error}</p>}
 {plan&&<><h4>{plan.name} — draft only</h4><p>Day 0, 3 and 7 are weekday review targets measured from the planned initial date. Bank holidays are not accounted for. Recheck hiring evidence and actual send date before every follow-up.</p>
 {plan.entries.map(entry=><details key={entry.client_id}><summary>{entry.company_name} · {entry.role}</summary><a href={entry.source_url} target="_blank" rel="noopener noreferrer">Original vacancy evidence</a> {entry.steps.map(step=><div key={step.day}><strong>{step.date} · {step.kind.replaceAll('_',' ')}</strong><label>Subject<input readOnly value={step.subject}/></label><label>Draft<textarea readOnly rows={8} value={step.message}/></label></div>)}<Link to={'/dashboard/clients/'+entry.client_id}>Client compliance and contact review</Link></details>)}
 <label className="check"><input disabled={busy||!!saved} type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>I reviewed the draft plan. Saving does not authorise contact or sending.</span></label><Button disabled={busy||!confirmed||!!saved} onClick={save}>{busy?'Saving…':'Save draft plans to client notes'}</Button></>}
 {saved&&<p role="status">{saved}</p>}
 <details><summary>Manual pre-follow-up checklist</summary><p>This checklist is a local review aid only; it does not read the inbox or clear compliance, and does not trigger a message.</p>
 {([{key:'replyReceived',label:'A reply has been received'},{key:'optOut',label:'An opt-out or suppression exists'},{key:'deliveryFailure',label:'A delivery failure occurred'},{key:'clientExcluded',label:'Client is excluded'},{key:'vacancyCurrent',label:'Vacancy has been reverified'},{key:'complianceConfirmed',label:'Current contact compliance confirmed'},{key:'inboxChecked',label:'Mailbox checked for replies and failures'}] as const).map(f=><label key={f.key} className="check"><input type="checkbox" checked={flags[f.key]} onChange={e=>setFlags(v=>({...v,[f.key]:e.target.checked}))}/><span>{f.label}</span></label>)}
 <p role="status">{gate.reviewable?'Checklist clear for separate manual review; not sending approval.':'Blocked: '+gate.blockers.map(x=>x.replaceAll('_',' ')).join(', ')}</p><Button variant="ghost" onClick={()=>setFlags({replyReceived:false,optOut:false,deliveryFailure:false,clientExcluded:false,vacancyCurrent:false,complianceConfirmed:false,inboxChecked:false})}>Reset checklist</Button></details>
 </Card>
}
