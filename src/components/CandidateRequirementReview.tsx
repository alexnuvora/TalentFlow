import {useState} from 'react';
import {Button} from './Ui';
type Requirement={quote:string;kind:'skill'|'qualification'|'experience'|'authorisation'};
type Evidence=Requirement&{mentions:{field:string;excerpt:string}[];status:string};
type Decision='evidenced'|'not_evidenced'|'unclear';
const kinds=['skill','qualification','experience','authorisation'] as const;
export default function CandidateRequirementReview({request,candidateId,clientId,vacancyId}:{request:(body:Record<string,unknown>)=>Promise<any>;candidateId:string;clientId:string;vacancyId:string}){
 const [excerpt,setExcerpt]=useState(''),[version,setVersion]=useState(''),[requirements,setRequirements]=useState<Requirement[]>([]),[review,setReview]=useState<Evidence[]>([]),[decisions,setDecisions]=useState<Record<number,Decision>>({}),[publicConfirmed,setPublicConfirmed]=useState(false),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [quote,setQuote]=useState(''),[kind,setKind]=useState<Requirement['kind']>('skill');
 function resetComparison(){setReview([]);setDecisions({});setConfirmed(false)}
 async function load(ai:boolean){
  setBusy(true);setError('');setRequirements([]);resetComparison();setExcerpt('');setVersion('');
  try{const data=await request({action:ai?'requirements':'requirement-source',candidate_id:candidateId,client_id:clientId,vacancy_id:vacancyId,public_evidence_confirmed:publicConfirmed});setExcerpt(data.excerpt);setVersion(data.source_version);setRequirements(data.requirements||[])}
  catch(e){setError(e instanceof Error?e.message:'Requirement source unavailable.')}finally{setBusy(false)}
 }
 function add(){const q=quote.trim().replace(/\s+/g,' ');if(!q||q.length>140||!excerpt.includes(q)||requirements.length>=8||requirements.some(r=>r.quote.toLowerCase()===q.toLowerCase())){setError('Use a unique exact phrase from the recorded excerpt (up to 140 characters).');return}setRequirements(r=>[...r,{quote:q,kind}]);setQuote('');setError('');resetComparison()}
 async function compare(){setBusy(true);setError('');setReview([]);setDecisions({});try{const data=await request({action:'compare-evidence',candidate_id:candidateId,client_id:clientId,vacancy_id:vacancyId,source_version:version,requirements_confirmed:confirmed,requirements});setReview(data.review||[])}catch(e){setError(e instanceof Error?e.message:'Evidence comparison unavailable.')}finally{setBusy(false)}}
 const supported=review.filter((_,i)=>decisions[i]==='evidenced').length;
 return <section className="form-card"><h4>Candidate requirement evidence review</h4><p>Review one candidate against explicit vacancy requirements. AI extracts only exact public advert phrases. Candidate records are compared internally, not sent to the model. A text mention is not proof of competence; no automatic ranking, rejection or placement decision.</p>
 <Button variant="ghost" disabled={busy} onClick={()=>void load(false)}>Load recorded vacancy evidence</Button>
 <label className="check"><input type="checkbox" disabled={busy} checked={publicConfirmed} onChange={e=>setPublicConfirmed(e.target.checked)}/><span>I confirmed that the excerpt contains only public job-related information, no personal contact details, and its use with the AI service is permitted.</span></label>
 <Button disabled={busy||!publicConfirmed} onClick={()=>void load(true)}>Extract requirements with AI</Button>
 {excerpt&&<><label>Recorded public excerpt<textarea readOnly rows={4} value={excerpt}/></label><p>Only the recorded excerpt is assessed, not the full advert or CV. Add or remove requirements after inspecting the original source.</p>
 {requirements.map((r,i)=><div className="list-row" key={r.quote}><div><strong>{r.quote}</strong><span>{r.kind}</span></div><Button variant="ghost" disabled={busy} onClick={()=>{setRequirements(items=>items.filter((_,j)=>j!==i));resetComparison()}}>Remove</Button></div>)}
 <label>Exact requirement phrase<input disabled={busy} maxLength={140} value={quote} onChange={e=>setQuote(e.target.value)}/></label><label>Category<select value={kind} disabled={busy} onChange={e=>setKind(e.target.value as Requirement['kind'])}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label><Button variant="ghost" disabled={busy||requirements.length>=8||!quote.trim()} onClick={add}>Add requirement</Button>
 <label className="check"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setReview([]);setDecisions({})}}/><span>I independently checked these job-related requirements against the original vacancy and confirmed they are necessary and appropriate.</span></label><Button disabled={busy||!confirmed||!requirements.length} onClick={()=>void compare()}>Compare candidate evidence</Button></>}
 {review.map((r,i)=><div className="list-row" key={r.quote} style={{flexWrap:'wrap'}}><div><strong>{r.quote}</strong>{r.mentions.length?r.mentions.map((m,j)=><p key={j}>{m.field}: {m.excerpt}</p>):<p>No exact mention in the selected fields. Check the CV and candidate directly; absence is not proof of a gap.</p>}</div><label>Human evidence decision<select value={decisions[i]||'unclear'} onChange={e=>setDecisions(d=>({...d,[i]:e.target.value as Decision}))}><option value="unclear">Unclear / not yet reviewed</option><option value="evidenced">Evidence confirmed</option><option value="not_evidenced">Evidence not confirmed</option></select></label></div>)}
 {review.length>0&&<p role="status">Human-reviewed evidence coverage: {supported} of {review.length} requirements ({Math.round(supported/review.length*100)}%). This is not a suitability probability or candidate ranking. Verify availability, actual qualifications, full advert and candidate permission separately. Review is transient.</p>}
 {error&&<p role="alert" className="alert error">{error}</p>}</section>
}
