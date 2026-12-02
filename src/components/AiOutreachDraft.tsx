import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Button} from './Ui';
import type {Prospect,Signal} from '../lib/recruitmentIntelligence.mjs';
import {classifyOpportunity} from '../lib/recruitmentIntelligence.mjs';
import {tones} from '../lib/outreachDraft.mjs';
import type {Tone} from '../lib/outreachDraft.mjs';

export default function AiOutreachDraft({client,vacancy}:{client:Prospect;vacancy:Signal}){
 const [tone,setTone]=useState<Tone>('consultative'),[draft,setDraft]=useState<{subject:string;message:string}|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[reviewed,setReviewed]=useState(false),[copied,setCopied]=useState(false);
 const [readiness,setReadiness]=useState<{configured:boolean;feature_approved:boolean;governance_approved:boolean;ready:boolean}|null>(null),[checking,setChecking]=useState(false);
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 const current=()=>classifyOpportunity(client,[vacancy]).stage==='verified';
 async function checkReadiness(){
  if(checking||busy)return;setChecking(true);setError('');setReadiness(null);
  try{
   const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
   const r=await fetch('/api/outreach-draft',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({action:'status'}),signal:AbortSignal.timeout(15000)});
   const data=await r.json();if(!r.ok||data.provider!=='agnes')throw Error(data.error||'Agnes status unavailable.');
   setReadiness(data);
  }catch(e){setError(e instanceof Error?e.message:'Agnes status unavailable.')}
  finally{setChecking(false)}
 }
 async function generate(){
  if(busy||!current())return;
  setBusy(true);setError('');setDraft(null);setReviewed(false);setCopied(false);
  const request=new AbortController();controller.current=request;
  try{
   const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
   const r=await fetch('/api/outreach-draft',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({client_id:client.id,vacancy_id:vacancy.id,tone}),signal:request.signal});
   const data=await r.json();if(!r.ok||!data.draft)throw Error(data.error||'Draft generation failed.');
   if(!request.signal.aborted)setDraft(data.draft);
  }catch(e){if(!request.signal.aborted)setError(e instanceof Error?e.message:'Draft generation failed')}
  finally{if(!request.signal.aborted)setBusy(false)}
 }
 async function copy(){
  if(!draft||!reviewed||!current())return;
  try{await navigator.clipboard.writeText('Subject: '+draft.subject+'\n\n'+draft.message);setCopied(true)}catch{setError('Clipboard unavailable. Select and copy the draft manually.')}
 }
 return <section className="form-card"><h4>Agnes AI writing assistant</h4><p>Uses the current company name, role and location only. No candidate CV, recipient details or previous correspondence are sent to the model. AI wording may be inaccurate; verify every claim.</p>
 <Button variant="ghost" disabled={checking||busy} onClick={checkReadiness}>{checking?'Checking…':'Check Agnes readiness'}</Button>
 {readiness&&<div role="status"><p>Agnes configuration: {readiness.configured?'Present':'Missing or unsupported'}. Workspace governance: {readiness.governance_approved?'Approved':'Not approved'}. Outreach: {readiness.feature_approved?'Enabled':'Disabled'}.</p><p>{readiness.ready?'Configuration checks passed. Live generation has not been tested.':'Agnes is not ready for outreach. Use the factual template.'}</p></div>}
 <label>Writing style<select disabled={busy} value={tone} onChange={e=>{setTone(e.target.value as Tone);setDraft(null);setReviewed(false);setCopied(false)}}>{tones.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
 <Button disabled={busy||checking||!current()||readiness?.ready===false} onClick={generate}>{busy?'Generating…':'Generate AI draft'}</Button>
 {error&&<p role="alert">{error}</p>}
 {draft&&<><label>Subject<input readOnly value={draft.subject}/></label><label>Draft message<textarea rows={10} readOnly value={draft.message}/></label>
 <label className="check"><input type="checkbox" checked={reviewed} onChange={e=>{setReviewed(e.target.checked);setCopied(false)}}/><span>I reviewed this wording against the vacancy evidence. This is not approval to send.</span></label>
 <div className="button-row"><Button disabled={!reviewed||!current()} onClick={copy}>Copy reviewed draft</Button><Link to={'/dashboard/clients/'+encodeURIComponent(client.id)}>Open existing client compliance and email review</Link></div>
 {copied&&<p role="status">Copied. Nothing has been sent.</p>}</>}
 </section>
}
