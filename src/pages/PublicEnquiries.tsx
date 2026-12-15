import EmployerPipeline,{type Employer} from './EmployerPipeline';
import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {Card,Button} from '../components/Ui';
import {supabase} from '../lib/supabase';
import {setSeo,noIndex} from '../lib/seo';

type Enquiry={follow_up_on:string|null;linked_client_id:string|null;id:string;created_at:string;name:string;email:string;company:string|null;reason:string;role_title:string|null;message:string;notification_status:string;triage_status:string;internal_notes:string|null;source_page:string|null;utm_source:string|null;utm_campaign:string|null};
const statusOptions=['new','contacted','qualified','closed'];
export default function PublicEnquiries(){
 const [clients,setClients]=useState<Employer[]>([]),[dueOnly,setDueOnly]=useState(false);
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/London'});
 const due=(r:Enquiry)=>r.reason==='employer'&&r.triage_status!=='closed'&&(r.follow_up_on?r.follow_up_on<=today:r.triage_status==='new');
 const clientFor=(r:Enquiry)=>clients.find(c=>c.id===r.linked_client_id);
 const signed=(r:Enquiry)=>{const date=clientFor(r)?.terms_accepted_at;return !!date&&Date.parse(date)>=Date.parse(r.created_at)};
 const [rows,setRows]=useState<Enquiry[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState('all'),[saving,setSaving]=useState(''),[drafts,setDrafts]=useState<Record<string,string>>({});
 useEffect(()=>{setSeo({title:'Website enquiries | Vorlen',description:'Private staff enquiry triage.',path:'/dashboard/enquiries',robots:noIndex});void load()},[]);
 async function load(){setLoading(true);setError('');const{data,error:e}=await supabase.from('public_enquiries').select('id,created_at,name,email,company,reason,role_title,message,notification_status,triage_status,internal_notes,source_page,utm_source,utm_campaign,follow_up_on,linked_client_id').order('created_at',{ascending:false}).limit(200);if(e)setError(e.message);else{setRows(data||[]);setDrafts(Object.fromEntries((data||[]).map((r:any)=>[r.id,r.internal_notes||''])))}
 const result=await supabase.from('clients').select('id,company_name,email,terms_accepted_at,status').order('company_name');
 if(result.error)setError(result.error.message);else setClients(result.data||[]);
 setLoading(false)}
 async function update(row:Enquiry,change:Partial<Pick<Enquiry,'triage_status'|'internal_notes'|'follow_up_on'|'linked_client_id'>>){setSaving(row.id);setError('');const{error:e}=await supabase.from('public_enquiries').update(change).eq('id',row.id).select('id').single();if(e)setError(e.message);else setRows(old=>old.map(r=>r.id===row.id?{...r,...change}:r));setSaving('')}
 const employerSources=useMemo(()=>{const counts=new Map<string,number>();for(const row of rows.filter(r=>r.reason==='employer')){const key=row.source_page||'Unknown landing page';counts.set(key,(counts.get(key)||0)+1)}return [...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))},[rows]);
 const filtered=useMemo(()=>rows.filter(r=>(!dueOnly||due(r))&&(status==='all'||r.triage_status===status)&&[r.name,r.email,r.company,r.reason,r.role_title,r.message,r.source_page,r.utm_source,r.utm_campaign].join(' ').toLowerCase().includes(search.toLowerCase())),[rows,status,search,dueOnly,today]);
 return <main className="page" style={{maxWidth:1080,margin:'0 auto'}}>
  <div className="page-actions"><div><div className="eyebrow">WEBSITE LEADS</div><h1>Website enquiries</h1><p>Enquiries received through Vorlen's public contact form. No messages are sent automatically from this screen.</p></div><Button variant="ghost" onClick={()=>void load()} disabled={loading}>Refresh</Button></div>
  {error&&<p className="alert error" role="alert">{error}</p>}
  <div className="recruiter-metric-grid"><Card><strong>{rows.filter(r=>r.triage_status==='new').length}</strong><span>New enquiries</span></Card><Card><strong>{rows.filter(r=>r.reason==='employer').length}</strong><span>Employer enquiries</span></Card><Card><strong>{rows.length}</strong><span>Latest records (up to 200)</span></Card></div>
  <Card><h2>Employer follow-up</h2>
   <p>{rows.filter(due).length} due · {rows.filter(r=>r.reason==='employer'&&r.triage_status==='qualified').length} qualified · {rows.filter(signed).length} linked to terms accepted since enquiry</p>
   <button className="btn" onClick={()=>{setDueOnly(!dueOnly);setStatus('all');setSearch('')}}>{dueOnly?'Show all enquiries':'Show due employers'}</button>
   <p>New requests without a date are due now. Check previous correspondence before replying. Counts cover the latest 200 enquiries.</p>
  </Card>
  <EmployerPipeline clients={clients}/>
  <Card><h2>Employer enquiries by landing page</h2><p className="muted">Based on the latest 200 saved enquiries, not all website visits. Source pages are captured on a best-effort basis; an untagged visit is not necessarily organic. Google and Bing referrals may include untagged ads.</p>{employerSources.length===0?<p>No employer enquiries in these records.</p>:<div style={{display:'grid',gap:8}}>{employerSources.map(([path,count])=><div key={path} style={{display:'flex',gap:12,justifyContent:'space-between',overflowWrap:'anywhere'}}><span>{path}</span><strong>{count}</strong></div>)}</div>}</Card>
  <div className="form-grid"><label>Search enquiries<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Person, business, vacancy, message or source"/></label><label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{statusOptions.map(s=><option key={s} value={s}>{s}</option>)}</select></label></div>
  {loading?<p role="status">Loading enquiries…</p>:filtered.length===0?<Card><p>No enquiries match your filters.</p></Card>:<div style={{display:'grid',gap:14,marginTop:20}}>{filtered.map(r=><Card key={r.id}>
   <div className="page-actions"><div><small>{new Date(r.created_at).toLocaleString('en-GB')} · {r.reason.toUpperCase()}</small><h2>{r.name}</h2><p>{r.company||'No company supplied'}{r.role_title?' · '+r.role_title:''}</p></div><span className="badge">{r.triage_status}</span></div>
   <p><a href={'mailto:'+encodeURIComponent(r.email)}>{r.email}</a></p><p className="muted">Email alert: {r.notification_status==='sent'?'Sent':r.notification_status==='failed'?'Failed — check the saved enquiry':r.notification_status==='not_configured'?'Not configured — follow up from this inbox':'Pending'}. The enquiry itself is saved.</p>
   {r.reason==='employer'&&<><div className="form-grid">
    <label>Next follow-up {due(r)?'· Due now':''}<input type="date" value={r.follow_up_on||''} disabled={saving===r.id} onChange={e=>void update(r,{follow_up_on:e.target.value||null})}/></label>
    <label>CRM employer<select disabled={saving===r.id} value={r.linked_client_id||''} onChange={e=>void update(r,{linked_client_id:e.target.value||null})}>
    <option value="">Select a verified match</option>{clients.map(c=><option key={c.id} value={c.id}>{c.company_name}{c.email?.toLowerCase()===r.email.toLowerCase()?' · email match':''}</option>)}</select></label>
   </div>{clientFor(r)?<Link to={'/dashboard/clients/'+r.linked_client_id}>Open employer record {signed(r)?'· Terms accepted since enquiry':''}</Link>:<Link to="/dashboard/clients">Find or create a prospect</Link>}</>}
   <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{r.message}</p>
   {(r.source_page||r.utm_source||r.utm_campaign)&&<p className="muted">Source: {r.source_page||'Direct'} · {r.utm_source||'Unspecified'}{r.utm_campaign?' / '+r.utm_campaign:''}</p>}
   <div className="form-grid"><label>Follow-up status<select value={r.triage_status} disabled={saving===r.id} onChange={e=>void update(r,{triage_status:e.target.value})}>{statusOptions.map(s=><option key={s} value={s}>{s}</option>)}</select></label><label className="full">Internal follow-up notes<textarea rows={3} value={drafts[r.id]||''} onChange={e=>setDrafts(old=>({...old,[r.id]:e.target.value}))} placeholder="Record contact outcome, owner and next step"/></label></div>
   <div className="button-row"><Button disabled={saving===r.id||drafts[r.id]===(r.internal_notes||'')} onClick={()=>void update(r,{internal_notes:drafts[r.id]})}>{saving===r.id?'Saving…':'Save notes'}</Button><a className="btn ghost" href={'mailto:'+encodeURIComponent(r.email)+'?subject='+encodeURIComponent('Your Vorlen enquiry')}>Reply in email app</a></div>
  </Card>)}</div>}
  <p className="muted" style={{marginTop:16}}>Only authorised Vorlen staff can view or update these enquiries. Contact data should be used solely to respond to the enquiry, subject to Vorlen's <Link to="/privacy">privacy notice</Link>.</p>
 </main>
}
