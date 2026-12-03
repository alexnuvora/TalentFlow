import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Button} from './Ui';
import type {Prospect,Signal} from '../lib/recruitmentIntelligence.mjs';
import {classifyOpportunity} from '../lib/recruitmentIntelligence.mjs';
import {tones} from '../lib/outreachDraft.mjs';
import type {Tone} from '../lib/outreachDraft.mjs';

export default function AiOutreachDraft({client,vacancy,agnesReady}:{client:Prospect;vacancy:Signal;agnesReady:boolean}){
 const [tone,setTone]=useState<Tone>('consultative'),[draft,setDraft]=useState<{subject:string;message:string}|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[reviewed,setReviewed]=useState(false),[copied,setCopied]=useState(false);
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 const current=()=>classifyOpportunity(client,[vacancy]).stage==='verified';
 async function generate(){
  if(busy||!current()||!agnesReady)return;
  setBusy(true);setError('');setDraft(null);setReviewed(false);setCopied(false);
  const request=new AbortController();controller.current=request;
  try{
   const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
   const r=await fetch('/api/outreach-draft',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({client_id:client.id,vacancy_id:vacancy.id,tone}),signal:request.signal});
   const data=await r.json();if(!r.ok||data.provider!=='agnes'||data.sent!==false||data.review_required!==true||!data.draft)throw Error(data.error||'Draft generation failed.');
   if(!request.signal.aborted)setDraft(data.draft);
  }catch(e){if(!request.signal.aborted)setError(e instanceof Error?e.message:'Draft generation failed')}
  finally{if(!request.signal.aborted)setBusy(false)}
 }
 async function copy(){
  if(!draft||!reviewed||!current())return;
  try{await navigator.clipboard.writeText('Subject: '+draft.subject+'\n\n'+draft.message);setCopied(true)}catch{setError('Clipboard unavailable. Select and copy the draft manually.')}
 }
 return <section className="form-card"><h4>Agnes AI writing assistant</h4><p>Uses the current company name, role and location only. No candidate CV, recipient details or previous correspondence are sent to the model. AI wording may be inaccurate; verify every claim.</p>
 {!agnesReady&&<p>Complete the Agnes readiness check above before generating a draft.</p>}
 <label>Writing style<select disabled={busy} value={tone} onChange={e=>{setTone(e.target.value as Tone);setDraft(null);setReviewed(false);setCopied(false)}}>{tones.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
 <Button disabled={busy||!current()||!agnesReady} onClick={generate}>{busy?'Generating…':'Generate AI draft'}</Button>
 {error&&<p role="alert">{error}</p>}
 {draft&&<><label>Subject<input readOnly value={draft.subject}/></label><label>Draft message<textarea rows={10} readOnly value={draft.message}/></label>
 <label className="check"><input type="checkbox" checked={reviewed} onChange={e=>{setReviewed(e.target.checked);setCopied(false)}}/><span>I reviewed this wording against the vacancy evidence. This is not approval to send.</span></label>
 <div className="button-row"><Button disabled={!reviewed||!current()} onClick={copy}>Copy reviewed draft</Button><Link to={'/dashboard/clients/'+encodeURIComponent(client.id)}>Open existing client compliance and email review</Link></div>
 {copied&&<p role="status">Copied. Nothing has been sent.</p>}</>}
 </section>
}
