import {useWorkspaceAccess} from '../lib/access';
import {Button} from '../components/Ui';
import {useEffect,useMemo,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {Card,Badge,Empty,SkeletonRows} from '../components/Ui';
export default function Applications(){
 const [params]=useSearchParams();
 const {canManageWorkspace,companyId}=useWorkspaceAccess();
 const [team,setTeam]=useState<any[]>([]),[links,setLinks]=useState<any[]>([]),[issue,setIssue]=useState(''),[ready,setReady]=useState(false);
 const [assignTo,setAssignTo]=useState(''),[working,setWorking]=useState(false),[expanded,setExpanded]=useState('');
 async function loadOwners(){
   setReady(false);setIssue('');
   const [profile,roles,active,records]=await Promise.all([
    supabase.from('profiles').select('id,full_name').eq('role','partner'),
    supabase.from('partner_profiles').select('user_id,specialism,active').eq('active',true).in('specialism',['candidate_sourcer','hybrid']),
    supabase.from('partner_onboarding').select('partner_id,status').eq('status','active'),
    supabase.from('partner_assignments').select('partner_id,candidate_id,job_id').is('completed_at',null)
   ]);
   if(profile.error||roles.error||active.error||records.error){setIssue('Could not verify current assignments. Please retry.');return}
   setTeam((profile.data||[]).filter(p=>roles.data?.some(x=>x.user_id===p.id)&&active.data?.some(x=>x.partner_id===p.id)));
   setLinks(records.data||[]);setReady(true)
 }
 useEffect(()=>{if(canManageWorkspace)void loadOwners()},[canManageWorkspace,companyId]);
 function owners(row:any){return links.filter(l=>l.candidate_id===row.candidate.id)}
 function eligible(row:any){return team.filter(p=>links.some(l=>l.job_id===row.job?.id&&l.partner_id===p.id))}
 async function assign(row:any){
   if(!canManageWorkspace||!ready||!companyId||working||!row.candidate?.id||owners(row).length||!eligible(row).some(p=>p.id===assignTo))return;
   setWorking(true);setIssue('');
   const {data:current,error:check}=await supabase.from('partner_assignments').select('partner_id').eq('candidate_id',row.candidate.id).is('completed_at',null);
   if(check||current?.length){await loadOwners();setIssue('Check the current candidate assignment before continuing.');setWorking(false);return}
   const {error}=await supabase.from('partner_assignments').insert({company_id:companyId,partner_id:assignTo,candidate_id:row.candidate.id,priority:'normal',objective:'Review application for '+row.job.title});
   if(error)setIssue(error.message);else{setExpanded('');setAssignTo('');await loadOwners()}
   setWorking(false)
 }
 function assignment(row:any){
   if(!ready||!row.candidate?.id)return 'Unavailable';
   if(owners(row).length)return owners(row).map(l=>team.find(u=>u.id===l.partner_id)?.full_name||'Assigned partner').join(', ');
   if(row.status!=='received')return 'No partner assigned';
   if(!eligible(row).length)return <Link to="/dashboard/partner-management">Check vacancy coverage</Link>;
   if(expanded!==row.id)return <Button variant="ghost" onClick={()=>{setAssignTo('');setExpanded(row.id)}}>Assign partner</Button>;
   return <div className="assignment-editor"><label>Candidate access<select value={assignTo} onChange={e=>setAssignTo(e.target.value)}><option value="">Select partner</option>{eligible(row).map(x=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label><small>Grants access to this candidate’s record.</small><div className="button-row"><Button disabled={!assignTo||working} onClick={()=>void assign(row)}>Confirm assignment</Button><Button variant="ghost" disabled={working} onClick={()=>setExpanded('')}>Cancel</Button></div></div>
 }
 const[rows,setRows]=useState<any[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState(''),[status,setStatus]=useState(params.get('status')==='received'?'received':'all');useEffect(()=>{let active=true;(async()=>{setLoading(true);setError('');const{data,error}=await supabase.functions.invoke('applications-list',{body:{}});if(!active)return;if(error){let detail=error.message||'Unable to load applications.';try{const context=(error as any).context;if(context instanceof Response){const body=await context.clone().json();if(body?.error)detail=body.error}}catch{}setError(detail);setRows([])}else setRows(data?.applications||[]);setLoading(false)})();return()=>{active=false}},[]);const statuses=useMemo(()=>Array.from(new Set(rows.map(x=>x.status).filter(Boolean))).sort(),[rows]);const filtered=useMemo(()=>rows.filter(a=>{const hay=`${a.candidate?.full_name||''} ${a.candidate?.email||''} ${a.job?.title||''}`.toLowerCase();return(!query||hay.includes(query.toLowerCase()))&&(status==='all'||a.status===status)}),[rows,query,status]);return <div className="page"><div className="page-actions"><div><h2>Applications</h2><p>Review every application in context and move directly into the recruiter workspace.</p></div></div>{issue&&<div role="alert" className="notice error">{issue} <Button variant="ghost" onClick={()=>void loadOwners()}>Refresh assignments</Button></div>}<div className="toolbar"><input aria-label="Search applications" placeholder="Search candidate, email or job…" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter by status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{status==='received'&&!statuses.includes('received')&&<option value="received">Received</option>}{statuses.map(s=><option key={s} value={s}>{String(s).replaceAll('_',' ')}</option>)}</select></div>{error&&<div className="alert error" role="alert">{error}</div>}{loading?<Card><SkeletonRows rows={5}/></Card>:error?null:rows.length===0?<Empty title="No applications yet" text="Publish a job and share its careers link to start receiving applications."/>:filtered.length===0?<Empty title="No matching applications" text="Change the search or status filter."/>:<Card><div className="table-wrap"><table><thead><tr><th>Candidate</th><th>Job</th><th>Status</th><th>Submitted</th>{canManageWorkspace&&<th>Candidate partner</th>}<th>Screening answers</th><th></th></tr></thead><tbody>{filtered.map(a=><tr key={a.id}><td data-label="Candidate"><strong>{a.candidate?.full_name||'Unknown candidate'}</strong><span>{a.candidate?.email||'—'}</span></td><td data-label="Job">{a.job?.title||'Unknown job'}</td><td data-label="Status"><Badge tone={a.status==='placed'?'green':a.status==='rejected'?'red':'blue'}>{String(a.status||'received').replaceAll('_',' ')}</Badge></td><td data-label="Submitted">{a.submitted_at?new Date(a.submitted_at).toLocaleString('en-GB'):'—'}</td>{canManageWorkspace&&<td data-label="Candidate partner">{assignment(a)}</td>}<td data-label="Screening answers">{a.answers&&Object.keys(a.answers).length>0?<details><summary>View screening answers ({Object.keys(a.answers).length})</summary><dl style={{whiteSpace:'normal',minWidth:180,maxWidth:360}}>{Object.entries(a.answers).map(([id,value])=>{const question=(Array.isArray(a.job?.application_questions)?a.job.application_questions:[]).find((q:any,i:number)=>String(q.id??'q'+(i+1))===id);return <div key={id} style={{marginBlock:12}}><dt><strong>{question?.question||question?.label||'Previous question ('+id+')'}</strong></dt><dd style={{margin:0,overflowWrap:'anywhere',whiteSpace:'pre-wrap'}}>{String(value??'Not answered')}</dd></div>})}</dl></details>:<span>No answers recorded</span>}</td><td data-label="Actions">{a.candidate?.id&&<Link to={`/dashboard/candidates/${a.candidate.id}`}>Open workspace →</Link>}</td></tr>)}</tbody></table></div></Card>}</div>}
