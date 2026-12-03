import {useEffect,useRef,useState} from 'react';
import {supabase} from '../lib/supabase';
import {Button,Card} from './Ui';

type Readiness={configured:boolean;feature_approved:boolean;ready:boolean};
export default function AiReadiness({onReady}:{onReady:(ready:boolean)=>void}){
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
   if(!response.ok||typeof data.configured!=='boolean'||typeof data.feature_approved!=='boolean'||data.live_request_tested!==false)throw Error('AI status unavailable.');
   const ready=data.configured&&data.feature_approved;
   if(!request.signal.aborted){setReadiness({configured:data.configured,feature_approved:data.feature_approved,ready});onReady(ready)}
  }catch(e){if(!request.signal.aborted)setError(e instanceof Error?e.message:'AI status unavailable.')}
  finally{if(!request.signal.aborted)setChecking(false)}
 }
 return <Card className="form-card"><h3>AI assistant readiness</h3><p>Check configuration and draft activation without selecting a vacancy or generating AI content.</p>
 <div className="button-row"><Button variant="ghost" disabled={checking} onClick={check}>{checking?'Checking…':'Check AI readiness'}</Button></div>
 {error&&<p role="alert">{error}</p>}
 {readiness&&<div role="status"><p>AI configuration: {readiness.configured?'Present':'Missing or unsupported'}. Draft generation: {readiness.feature_approved?'Enabled':'Disabled'}.</p><p>{readiness.ready?'Configuration checks passed. Live generation has not been tested.':'AI drafting is not enabled. Use the factual template.'}</p></div>}
 </Card>
}
