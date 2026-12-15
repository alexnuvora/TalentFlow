import {useEffect,useRef} from 'react';
import {trackSiteEvent} from './siteAnalytics';
export function useEmployerJourney(enabled=true){
 const active=useRef(false),invalid=useRef(false);
 useEffect(()=>{
  const path=window.location.pathname;
  function exit(){
   if(active.current)trackSiteEvent('employer_form_exit',path);
   active.current=false;
  }
  window.addEventListener('pagehide',exit);
  return ()=>{window.removeEventListener('pagehide',exit);exit()};
 },[enabled]);
 function start(){
  if(enabled&&!active.current){active.current=true;trackSiteEvent('employer_form_start')}
  invalid.current=false;
 }
 return {start,invalid(){if(enabled&&!invalid.current){invalid.current=true;trackSiteEvent('employer_validation_error')}},
  attempt(){if(enabled){start();trackSiteEvent('employer_submit_attempt')}},
  failed(){if(enabled)trackSiteEvent('employer_submit_error')},
  done(){active.current=false}};
}
