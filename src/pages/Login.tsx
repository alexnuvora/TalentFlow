import {useEffect,useState,useCallback} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {signIn} from '../lib/api';
import {supabase} from '../lib/supabase';
import {safeWorkspaceRedirect} from '../lib/sessionRedirect.mjs';
import AuthShell from './AuthShell';
import {setSeo,noIndex} from '../lib/seo';
export default function Login(){
 const [searchParams]=useSearchParams(),nav=useNavigate();
 const redirect=safeWorkspaceRedirect(searchParams.get('redirect')),clientAccess=redirect.startsWith('/client');
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(false),[restoring,setRestoring]=useState(true),[sessionProblem,setSessionProblem]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>setSeo({title:'Sign in | Vorlen',description:'Sign in to your Vorlen recruitment workspace.',path:'/login',robots:noIndex}),[]);
 const destination=useCallback(async(userId:string)=>{
  const {data:p,error:profileError}=await supabase.from('profiles').select('role,client_id').eq('id',userId).maybeSingle();
  if(profileError)throw new Error('Your workspace is temporarily unavailable. Please try again.');
  if(!p||!['owner','manager','recruiter','partner','viewer'].includes(p.role))throw new Error('This account does not have access to a Vorlen workspace. Contact your account team for an invitation.');
  if(redirect)return redirect;
  if(p.role==='partner'){const{data:active,error}=await supabase.rpc('partner_is_active');if(error)throw new Error('Unable to check partner access. Please try again.');return active===true?'/dashboard/partner':'/dashboard/partner-onboarding';}
  return p.role==='viewer'?'/client':'/dashboard';
 },[redirect]);
 useEffect(()=>{
  let active=true;
  setRestoring(true);setError('');setSessionProblem(false);
  void(async()=>{try{
   const {data,error}=await supabase.auth.getSession();
   if(!active)return;
   if(error)throw new Error('Could not restore your session. Please try again.');
   if(!data.session)return;
   const target=await destination(data.session.user.id);
   if(active)nav(target,{replace:true});
  }catch(e){if(active){setSessionProblem(true);setError(e instanceof Error?e.message:'Could not restore your session.');}}finally{if(active)setRestoring(false)}})();
  return()=>{active=false};
 },[destination,nav,retry]);
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(restoring||loading||sessionProblem)return;setError('');setLoading(true);
  try{
   const {data,error}=await signIn(email,password);
   if(error||!data.user){setError('Email or password is incorrect, or sign-in is temporarily unavailable.');return}
   try{const target=await destination(data.user.id);nav(target,{replace:true})}catch(e){setSessionProblem(true);throw e}
  }catch(e){setError(e instanceof Error?e.message:'Sign-in could not be completed.')}finally{setLoading(false)}
 }
 async function switchAccount(){
  setLoading(true);setError('');
  try{const{error}=await supabase.auth.signOut({scope:'local'});if(error)throw error;setPassword('');setSessionProblem(false);setRetry(n=>n+1)}
  catch{setError('Could not sign out. Please try again.')}finally{setLoading(false)}
 }
 return <AuthShell eyebrow={clientAccess?"SECURE CLIENT ACCESS":"WELCOME BACK"} title={clientAccess?"Sign in to review candidates":"Sign in to your workspace"} copy={clientAccess?"Use your invited work email and password. You will return to your secure client candidate-review workspace after signing in.":"Continue managing candidates, clients and placements."} footer={<>{clientAccess?"No invitation or login details?":"Need access?"} <Link to="/contact">Contact your account team</Link></>}>
 {restoring?<p role="status">Restoring your secure session…</p>:sessionProblem?<div className="customer-form"><div className="form-error" role="alert">{error}</div><button className="customer-primary" disabled={loading} onClick={()=>setRetry(n=>n+1)}>Retry session</button><button type="button" className="btn" disabled={loading} onClick={()=>void switchAccount()}>Sign out and use another account</button></div>:<form className="customer-form" onSubmit={submit}><label>Work email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.co.uk"/></label><label htmlFor="login-password">Password<input id="login-password" aria-label="Password" required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/><small><Link to="/forgot-password">Forgot your password?</Link></small></label>{error&&<div className="form-error" role="alert">{error}</div>}<button className="customer-primary" type="submit" disabled={loading}>{loading?'Signing in…':'Sign in'}</button></form>}
 </AuthShell>
}
