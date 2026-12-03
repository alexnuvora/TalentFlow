import {useEffect,useRef,useState} from 'react';
import {supabase} from '../lib/supabase';
import {Button,Card} from './Ui';

type Readiness={configured:boolean;feature_approved:boolean;governance_approved:boolean;ready:boolean};
export default function AgnesReadiness({onReady}:{onReady:(ready:boolean)=>void}){
 const [readiness,setReadiness]=useState<Readiness|null>(null),[checking,setChecking]=useState(false),[error,setError]=useState('');
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 async function check(){
  if(checking)return;
  const request=new AbortController();controller.current=request;
  setChecking(true);setError('');setReadiness(null);onReady(false);
  try{
   const {data:{session}}=await supabase.auth.getSession();
   if(!session)throw Error('Sign in required.');
   const response=await fetch('/api/outreach-draft',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({action:'status'}),signal:AbortSignal.any([request.signal,AbortSignal.timeout(15000)])});
   const data=await response.json();
   if(!response.ok||data.provider!=='agnes'||typeof data.configured!=='boolean'||typeof data.feature_approved!=='boolean'||typeof data.governance_approved!=='boolean'||data.live_request_tested!==false)throw Error(typeof data.error==='string'?data.error:'Agnes status unavailable.');
   const ready=data.configured&&data.feature_approved&&data.governance_approved;
   if(!request.signal.aborted){setReadiness({configured:data.configured,feature_approved:data.feature_approved,governance_approved:data.governance_approved,ready});onReady(ready)}
  }catch(e){if(!request.signal.aborted)setError(e instanceof Error?e.message:'Agnes status unavailable.')}
  finally{if(!request.signal.aborted)setChecking(false)}
 }
 return <Card className="form-card"><h3>Agnes AI readiness</h3><p>Check configuration and workspace approval without selecting a vacancy or generating AI content.</p>
 <div className="button-row"><Button variant="ghost" disabled={checking} onClick={check}>{checking?'Checking…':'Check Agnes readiness'}</Button></div>
 {error&&<p role="alert">{error}</p>}
 {readiness&&<div role="status"><p>Agnes configuration: {readiness.configured?'Present':'Missing or unsupported'}. Workspace governance: {readiness.governance_approved?'Approved':'Not approved'}. Outreach: {readiness.feature_approved?'Enabled':'Disabled'}.</p><p>{readiness.ready?'Configuration checks passed. Live generation has not been tested.':'Agnes is not ready for outreach. Use the factual template.'}</p></div>}
 </Card>
}
