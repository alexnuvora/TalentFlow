import {Ownership} from '../components/PartnerDailyWork';
import {useEffect,useMemo,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {Badge,Card,Empty,SkeletonRows} from '../components/Ui';
import {supabase} from '../lib/supabase';
import {useWorkspaceAccess} from '../lib/access';
import {canSourceForJob,partnerSourcingMeta} from '../lib/vacancyState';

const scopeLabel=(scope:string)=>scope==='candidate_and_vacancy'?'Assigned candidate + vacancy':scope==='candidate'?'Assigned candidate':scope==='client_submission'?'Official submission on your vacancy':'Assigned vacancy';
const toneFor=(status:string)=>status==='placed'?'green':status==='rejected'||status==='withdrawn'?'red':status==='offer'||status==='interview'?'amber':'blue';

export default function PartnerApplications(){
 const access=useWorkspaceAccess(),[params]=useSearchParams();
 const [refresh,setRefresh]=useState(0);
 const [sending,setSending]=useState(''),[feedback,setFeedback]=useState('');
 async function requestAccess(a:any){
   if(sending||a.scope!=='vacancy'||a.ownership!=='unassigned'||a.accessPending||!a.candidate?.id||!canSourceForJob(a.job))return;
   setSending(a.id);setFeedback('');
   const {error}=await supabase.rpc('partner_request_candidate_access',{
      p_candidate:a.candidate.id,p_job:a.job.id,p_reason:'Review incoming application for '+a.job.title
   });
   setSending('');
   if(error){setFeedback(error.message);return}
   setRows(list=>list.map(item=>item.id===a.id?{...item,accessPending:true}:item));
   setFeedback('Access requested. A manager will review your request for '+a.job.title+'.');
 }
 const[rows,setRows]=useState<any[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState(''),[status,setStatus]=useState(params.get('status')==='received'?'received':'all');
 useEffect(()=>{if(access.loading)return;if(!access.candidateProcessingActive){setRows([]);setError('');setLoading(false);return}let active=true;(async()=>{setLoading(true);setError('');const{data,error}=await supabase.functions.invoke('partner-applications-list',{body:{}});if(!active)return;if(error){let detail=error.message||'Unable to load applications.';try{const context=(error as any).context;if(context instanceof Response){const body=await context.clone().json();if(body?.error)detail=body.error}}catch{}setError(detail);setRows([])}else if(!Array.isArray(data?.applications)){setError('Applications could not be loaded.');setRows([])}
 else {
    const items=data.applications;
    // Older deployments omitted sourcing state. Read it only from the partner's own visible jobs.
    const missing=items.filter((a:any)=>a.job?.status==='draft'&&!a.job.partner_sourcing_state).map((a:any)=>a.job.id);
    const [jobs,pending]=await Promise.all([
      missing.length?supabase.from('jobs').select('id,status,partner_sourcing_state').in('id',missing):Promise.resolve({data:[],error:null}),
      access.partnerCanSourceCandidates?supabase.from('partner_candidate_access_requests').select('candidate_id,job_id,status').eq('status','pending'):Promise.resolve({data:[],error:null})
    ]);
    if(!active)return;
    if(jobs.error||pending.error){setRows([]);setError('Could not verify vacancy permissions and access requests.')}
    else setRows(items.map((a:any)=>({
      ...a,job:a.job?{...a.job,...jobs.data?.find((j:any)=>j.id===a.job.id)}:null,
      accessPending:pending.data?.some((r:any)=>r.status==='pending'&&r.candidate_id===a.candidate?.id&&r.job_id===a.job?.id)
    })));
 }
 setLoading(false)})();return()=>{active=false}},[access.loading,access.candidateProcessingActive,access.partnerCanSourceCandidates,refresh]);
 useEffect(()=>{setStatus(params.get('status')==='received'?'received':'all')},[params]);
 const statuses=useMemo(()=>Array.from(new Set(rows.map(x=>x.status).filter(Boolean))).sort(),[rows]);
 const linkedJob=params.get('job'),linkedApplication=params.get('application'),linkedCandidate=params.get('candidate');
 const filtered=useMemo(()=>rows.filter(a=>{const hay=`${a.candidate?.full_name||''} ${a.candidate?.email||''} ${a.job?.title||''} ${a.job?.client?.company_name||''}`.toLowerCase();return(!linkedJob||a.job?.id===linkedJob)&&(!linkedApplication||a.id===linkedApplication)&&(!linkedCandidate||a.candidate?.id===linkedCandidate)&&(!query||hay.includes(query.toLowerCase()))&&(status==='all'||a.status===status)}),[rows,query,status,linkedApplication,linkedCandidate,linkedJob]);
 if(!access.loading&&!access.candidateProcessingActive)return <div className="page partner-page applications-page"><div className="page-actions"><div><div className="eyebrow">RECRUITMENT</div><h2>Applications</h2><p>Application handling is unavailable while candidate processing is disabled.</p></div></div><Card><h3>Candidate processing is disabled</h3><p>Vorlen will unlock assigned applications when the candidate-processing compliance checkpoint is active.</p></Card></div>;
 return <div className="page partner-page applications-page">
  <div className="page-actions"><div><div className="eyebrow">RECRUITMENT</div><h2>Applications</h2><p>{access.partnerCanSourceCandidates?'Review applications for your assigned vacancies and candidates.':'See only official client submissions on vacancies assigned to you.'}</p></div></div>
  <div className="recruiter-metric-grid"><div><strong>{loading?'…':rows.length}</strong><span>Total applications</span></div><div><strong>{loading?'…':rows.filter((a:any)=>a.status==='received').length}</strong><span>New applications</span></div><div><strong>{loading?'…':rows.filter((a:any)=>String(a.status).includes('interview')).length}</strong><span>Interview activity</span></div><div><strong>{loading?'…':rows.filter((a:any)=>['placed','offer'].includes(a.status)).length}</strong><span>Offer / placed</span></div></div>  <details className="disclosure"><summary>What can I see?</summary> {access.partnerCanSourceCandidates?'You can open candidates assigned to you. For unassigned applicants, request access before making contact.':'As the client-side vacancy owner, you see only candidates who have reached an official client submission; candidate email, CV and screening data stay with the authorised candidate workflow.'} Other partners&apos; unrelated recruitment records are not exposed.</details>
  {!loading&&access.partnerCanSourceCandidates&&rows.some(a=>a.scope==='vacancy'&&!a.ownership)&&<p className="notice">Ownership could not be verified. Check with management before contacting anyone.</p>}
  {feedback&&<div role="status" className="notice">{feedback}</div>}
  {(linkedJob||linkedApplication||linkedCandidate||query||status!=='all')&&<div className="button-row">
   {(linkedJob||linkedApplication||linkedCandidate)&&<strong>Showing a linked record</strong>}
   <Link className="btn ghost" to="/dashboard/partner/applications" onClick={()=>{setQuery('');setStatus('all')}}>View all applications</Link>
  </div>}
  <p className="muted" role="status">Showing {loading?"…":filtered.length} of {rows.length} applications{linkedJob||linkedApplication||linkedCandidate?" (linked-record filter active)":status!=="all"||query?" (filters active)":""}.</p><div className="toolbar"><input aria-label="Search partner applications" placeholder="Search candidate, email, vacancy or client…" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter partner applications by status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{statuses.map(s=><option key={s} value={s}>{String(s).replaceAll('_',' ')}</option>)}</select></div>
  {error&&<div className="alert error" role="alert">{error} <button className="btn ghost" onClick={()=>setRefresh(n=>n+1)}>Retry</button></div>}
  {loading?<Card><SkeletonRows rows={5}/></Card>:error?null:rows.length===0?<Empty title="No assigned applications yet" text="Applications will appear here when they relate to a candidate or vacancy actively assigned to you."/>:filtered.length===0?<Empty title="No matching applications" text="Change the search or status filter."/>:<div className="recruiter-card-grid">{filtered.map(a=><article className="recruiter-profile-card" key={a.id}><div className="recruiter-vacancy-card-top"><span className="recruiter-eyebrow">APPLICATION</span><Badge tone={toneFor(a.status) as any}>{String(a.status||'received').replaceAll('_',' ')}</Badge></div><h3>{a.candidate?.full_name||'Candidate'}</h3><p className="muted">{['candidate','candidate_and_vacancy'].includes(a.scope)?a.candidate?.email||'No email recorded':'Contact details restricted'}</p><div className="recruiter-vacancy-facts"><div><small>Vacancy</small><strong>{a.job?.title||'Vacancy'}</strong>{a.job&&<small>{partnerSourcingMeta(a.job).shortLabel}</small>}</div><div><small>Client</small><strong>{a.job?.client?.company_name||'Client'}</strong></div></div><Ownership row={a}/><p className="recruiter-vacancy-status">{scopeLabel(a.scope)} · Submitted {a.submitted_at?new Date(a.submitted_at).toLocaleString('en-GB'):'date not recorded'}</p><div className="recruiter-profile-actions">{access.partnerCanSourceCandidates&&a.candidate?.id&&['candidate','candidate_and_vacancy'].includes(a.scope)?<Link className="btn" to={'/dashboard/partner/candidates/'+a.candidate.id+(a.job?.id?'?job='+encodeURIComponent(a.job.id):'')}>Open candidate</Link>:null}{
 a.scope==='vacancy'&&a.ownership==='unassigned'&&!a.accessPending&&access.partnerCanSourceCandidates&&a.candidate?.id&&a.job?.id&&canSourceForJob(a.job)&&!['rejected','withdrawn','placed'].includes(a.status)
   ?<button type="button" className="btn" disabled={!!sending} onClick={()=>void requestAccess(a)}>{sending===a.id?'Requesting…':'Request candidate access'}</button>:null}
 {a.job?.id&&(access.partnerCanSourceCandidates&&canSourceForJob(a.job)&&a.scope==='candidate_and_vacancy'
  ?<Link className="btn ghost" to={'/dashboard/partner/pipeline?job='+encodeURIComponent(a.job.id)+'&candidate='+encodeURIComponent(a.candidate.id)}>View pipeline</Link>
  :a.scope!=='candidate'&&<Link className="btn ghost" to={'/dashboard/partner/vacancies?job='+encodeURIComponent(a.job.id)}>Open vacancy</Link>)}</div></article>)}</div>}
 </div>;
}
