import {useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Card,Button} from './Ui';
import {reviewContact,contactResearchNote} from '../lib/contactResearch.mjs';
import type {ContactResearchInput} from '../lib/contactResearch.mjs';
import type {Prospect} from '../lib/recruitmentIntelligence.mjs';

const blank:ContactResearchInput={name:'',role_title:'',email:'',phone:'',source_url:'',evidence:'',confirmed:false};
export default function ContactResearch({clients}:{clients:Prospect[]}){
 const [id,setId]=useState(''),[form,setForm]=useState(blank),[preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 const client=clients.find(c=>c.id===id);
 const excluded=client&&(['closed','paused'].includes(client.status||'')||['do_not_contact','do_not_call','not_interested','wrong_number'].includes(client.call_status||''));
 function change(key:keyof ContactResearchInput,value:string|boolean){setForm(f=>({...f,[key]:value,...(key==='confirmed'?{}:{confirmed:false})}));setPreview('');setSaved(false)}
 function validate(){setError('');setPreview('');try{if(!client||excluded)throw Error('Select an eligible client.');setPreview(contactResearchNote(reviewContact(form,client.website)))}catch(e){setError(e instanceof Error?e.message:'Review failed')}}
 async function save(){
  if(!preview||!client||excluded||busy)return;
  setBusy(true);setError('');
  try{
   const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
   const r=await fetch('/api/contact-research',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({client_id:id,record:form})});
   const data=await r.json();if(!r.ok||!data.id)throw Error(data.error||'Save failed.');
   setSaved(true);setPreview('');setForm(blank);
  }catch(e){setError(e instanceof Error?e.message:'Save failed')}finally{setBusy(false)}
 }
 return <Card className="form-card"><h3>Review recruitment contacts</h3><p>Record only published professional details from an independently checked official company website. This adds an audited research note, not an approved recipient or portal user.</p>
 <label>Client<select disabled={busy} value={id} onChange={e=>{setId(e.target.value);setForm(blank);setPreview('');setSaved(false);setError('')}}><option value="">Select a client</option>{clients.map(c=><option key={c.id} value={c.id}>{c.company_name}</option>)}</select></label>
 {client&&<p>Recorded website: {client.website||'Not recorded — update client first'}. <Link to={'/dashboard/clients/'+encodeURIComponent(client.id)}>Open client</Link></p>}
 {excluded&&<p role="alert">This client is excluded from contact research.</p>}
 {client&&!excluded&&<div className="form-grid">
 <label>Name or department<input disabled={busy} value={form.name} onChange={e=>change('name',e.target.value)}/></label>
 <label>Published role<input disabled={busy} value={form.role_title} onChange={e=>change('role_title',e.target.value)}/></label>
 <label>Published business email<input disabled={busy} type="email" value={form.email} onChange={e=>change('email',e.target.value)}/></label>
 <label>Published business telephone<input disabled={busy} type="tel" value={form.phone} onChange={e=>change('phone',e.target.value)}/></label>
 <label className="full">Official source URL<input disabled={busy} type="url" value={form.source_url} onChange={e=>change('source_url',e.target.value)}/></label>
 <label className="full">Source evidence<textarea disabled={busy} rows={4} value={form.evidence} onChange={e=>change('evidence',e.target.value)} placeholder="Record how the original page identifies this contact and channel."/></label>
 <label className="check full"><input disabled={busy} type="checkbox" checked={form.confirmed} onChange={e=>change('confirmed',e.target.checked)}/><span>I reviewed the original source, verified the business identity and published details, and confirmed permitted use. This is not consent.</span></label>
 <Button disabled={busy||!form.confirmed} onClick={validate}>Preview research note</Button>
 </div>}
 {preview&&<><label>Reviewed research note<textarea readOnly rows={10} value={preview}/></label><Button disabled={busy} onClick={save}>{busy?'Saving…':'Save research note to CRM'}</Button></>}
 {saved&&client&&<p role="status">Research saved. <Link to={'/dashboard/clients/'+encodeURIComponent(client.id)}>View client notes</Link>. No contacts have been messaged.</p>}
 {error&&<p role="alert">{error}</p>}
 </Card>
}
