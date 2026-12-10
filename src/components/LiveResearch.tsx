import {useEffect,useRef,useState} from 'react';
import {supabase} from '../lib/supabase';
import {Card,Button} from './Ui';
import type {ResearchInput,SearchResult} from '../lib/researchSearch.mjs';
import type {Prospect} from '../lib/recruitmentIntelligence.mjs';

export default function LiveResearch({clients}:{clients:Prospect[]}){
 const [kind,setKind]=useState<'hiring'|'contacts'>('hiring'),[role,setRole]=useState(''),[location,setLocation]=useState('Greater Manchester'),[companyId,setCompanyId]=useState('');
 const [results,setResults]=useState<SearchResult[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[complete,setComplete]=useState(false);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 const company=clients.find(c=>c.id===companyId);
 async function search(){
  if(busy)return;
  const input:ResearchInput=kind==='hiring'?{kind,role,location}:{kind,company:company?.company_name||''};
  setBusy(true);setResults([]);setError('');setComplete(false);
  const controller=new AbortController();request.current=controller;
  try{
   const {data:{session}}=await supabase.auth.getSession();
   if(!session)throw Error('Sign in required.');
   const response=await fetch('/api/recruitment-research',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify(input),signal:controller.signal,cache:'no-store'});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'Search failed.');
   if(!controller.signal.aborted){setResults(Array.isArray(data.results)?data.results:[]);setComplete(true)}
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Search failed')}
  finally{if(!controller.signal.aborted)setBusy(false)}
 }
 function clear(){request.current?.abort();setBusy(false);setResults([]);setComplete(false);setError('')}
 return <Card className="form-card"><h3>Live research</h3><p>Search for hiring signals or official recruitment contacts. Search results are temporary leads, not verified vacancy or contact records. Check the original employer website and permitted use before recording independent evidence.</p>
 <div className="form-grid"><label>Research type<select disabled={busy} value={kind} onChange={e=>{clear();setKind(e.target.value as 'hiring'|'contacts')}}><option value="hiring">Hiring companies</option><option value="contacts">Recruitment contacts</option></select></label>
 {kind==='hiring'?<><label>Role / sector<input disabled={busy} value={role} onChange={e=>{setRole(e.target.value);clear()}}/></label><label>Location<input disabled={busy} value={location} onChange={e=>{setLocation(e.target.value);clear()}}/></label></>:<label>Existing company<select disabled={busy} value={companyId} onChange={e=>{clear();setCompanyId(e.target.value)}}><option value="">Select company</option>{clients.map(c=><option key={c.id} value={c.id}>{c.company_name}</option>)}</select></label>}</div>
 <div className="button-row"><Button disabled={busy||(kind==='hiring'?(!role.trim()||!location.trim()):!company)} onClick={search}>{busy?'Searching…':'Search live sources'}</Button><Button variant="ghost" onClick={clear}>Clear results</Button></div>
 {error&&<p role="alert">{error}</p>}{complete&&<p role="status">{results.length} unverified search results</p>}
 {results.map(r=><div className="list-row" key={r.url}><div><strong>{r.title}</strong><span>{r.description}</span><a href={r.url} target="_blank" rel="noopener noreferrer">Review original source</a></div></div>)}
 </Card>
}
