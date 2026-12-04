import {useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Card,Button} from './Ui';
import CandidateRequirementReview from './CandidateRequirementReview';
type Candidate={id:string;name:string};
type Match={client_id:string;vacancy_id:string;company_name:string;title:string;location:string;source_url:string;groups:string[]};
type Checks={specificPermission:boolean;suitabilityReviewed:boolean;availabilityConfirmed:boolean;privacyReviewed:boolean};
const blank:Checks={specificPermission:false,suitabilityReviewed:false,availabilityConfirmed:false,privacyReviewed:false};
const labels:Record<keyof Checks,string>={specificPermission:'Candidate specifically authorised representation for this employer and role; permission is recorded.',suitabilityReviewed:'I checked the actual requirements against candidate experience, qualifications and authorisations.',availabilityConfirmed:'I confirmed current availability, interest and location suitability.',privacyReviewed:'I reviewed privacy and re-identification risk; no CV or identifying information will be shared.'};
export default function MostPlaceableCandidate(){
 const [candidates,setCandidates]=useState<Candidate[]>([]),[candidate,setCandidate]=useState(''),[matches,setMatches]=useState<Match[]>([]),[selected,setSelected]=useState<Match|null>(null),[checks,setChecks]=useState<Checks>(blank);
 const [draft,setDraft]=useState<{subject:string;message:string}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[info,setInfo]=useState(''),[loaded,setLoaded]=useState(false);
 async function request(body:Record<string,unknown>){
  const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error('Sign in required.');
  const r=await fetch('/api/mpc',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify(body)});
  const data=await r.json();if(!r.ok)throw Error(data.error||'MPC request failed');return data;
 }
 function reset(){setMatches([]);setSelected(null);setChecks(blank);setDraft(null);setInfo('');setError('')}
 async function load(){setBusy(true);reset();setCandidate('');setCandidates([]);setLoaded(false);try{const data=await request({action:'list'});setCandidates(data.candidates||[]);setLoaded(true);setInfo(data.truncated?'Limited to the first 200 opted-in qualified records.':'Eligible records loaded. Specific representation authority still requires review.')}catch(e){setError(e instanceof Error?e.message:'Load failed')}finally{setBusy(false)}}
 async function find(){setBusy(true);reset();try{const data=await request({action:'match',candidate_id:candidate});setMatches(data.matches||[]);setInfo(data.truncated?'Partial search: up to 1,000 companies and 1,000 verified vacancy records.':'Search completed. Occupation overlap only; no suitability decision has been made.')}catch(e){setError(e instanceof Error?e.message:'Search failed')}finally{setBusy(false)}}
 async function generate(){if(!selected)return;setBusy(true);setDraft(null);setError('');try{const data=await request({action:'draft',candidate_id:candidate,client_id:selected.client_id,vacancy_id:selected.vacancy_id,checks});setDraft(data.draft)}catch(e){setError(e instanceof Error?e.message:'Draft failed')}finally{setBusy(false)}}
 return <Card className="form-card"><h3>Most Placeable Candidate (MPC)</h3><p>Find potential employers for qualified candidates. Occupation groups provide research leads, not rankings of candidate suitability. Only management can access this workflow.</p>
 <Button disabled={busy} onClick={load}>Load eligible candidates</Button>
 {loaded&&<label>Candidate (internal only)<select disabled={busy} value={candidate} onChange={e=>{reset();setCandidate(e.target.value)}}><option value="">Select candidate</option>{candidates.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
 {loaded&&!candidates.length&&<p>No candidates meet the current record checks. Review candidate permission, terms, CV and marketing preferences; never change preferences just to enable outreach.</p>}
 <Button disabled={busy||!candidate} onClick={find}>Find matching employer vacancies</Button>
 {info&&<p role="status">{info}</p>}{error&&<p role="alert">{error}</p>}
 {matches.map(m=><div className="list-row" key={m.vacancy_id}><div><strong>{m.company_name} · {m.title}</strong><span>{m.location||'Location not stated'} · {m.groups.join(', ')}</span><a href={m.source_url} target="_blank" rel="noopener noreferrer">Check vacancy source</a></div><Button disabled={busy} variant="ghost" onClick={()=>{setSelected(m);setChecks(blank);setDraft(null);setError('')}}>Review introduction</Button></div>)}
 {selected&&<div className="form-card"><h4>{selected.company_name} — {selected.title}</h4>
 <CandidateRequirementReview key={candidate+'-'+selected.vacancy_id} request={request} candidateId={candidate} clientId={selected.client_id} vacancyId={selected.vacancy_id}/>
 {Object.entries(labels).map(([k,label])=><label key={k} className="check"><input type="checkbox" disabled={busy} checked={checks[k as keyof Checks]} onChange={e=>{setChecks(x=>({...x,[k]:e.target.checked}));setDraft(null)}}/><span>{label}</span></label>)}
 <Button disabled={busy||!Object.values(checks).every(Boolean)} onClick={generate}>Prepare non-identifying draft</Button>
 {draft&&<><label>Subject<input readOnly value={draft.subject}/></label><label>Draft<textarea readOnly rows={9} value={draft.message}/></label><p>Draft only. Recheck current candidate permission and employer communication compliance before use. No message has been sent.</p><Link to={'/dashboard/clients/'+selected.client_id}>Open client compliance review</Link></>}
 </div>}
 </Card>
}
