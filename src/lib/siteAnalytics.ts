import {analyticsAllowed,analyticsPath,trafficSource} from './siteConsent.mjs';
type EventName='employer_form_start'|'employer_form_exit'|'employer_submit_attempt'|'employer_submit_error'|'employer_validation_error'|'employer_cta'|'employer_email_click'|'employer_fee_click'|'page_view'|'employer_enquiry'|'candidate_application'|'interest_registered'|'application_details_completed'|'application_submit_attempted'|'application_submit_failed';
let source='',lastPage='';
export function resetSiteVisit(){source='';lastPage=''}
export function trackSiteEvent(event:EventName,path=window.location.pathname){
 const page=analyticsPath(path);
 if(!page||!analyticsAllowed(window.location.pathname))return;
 if(!source)source=trafficSource(window.location.search,document.referrer);
 void fetch('/api/site-analytics',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({event,page,source}),keepalive:event!=='page_view',priority:'low',signal:AbortSignal.timeout(8000)}).then(response=>response.text()).catch(()=>{});
}
export function trackSitePage(key:string){
 if(!analyticsAllowed(window.location.pathname))return;
 const identity=key+':'+window.location.pathname;
 if(identity===lastPage)return;
 lastPage=identity;
 trackSiteEvent('page_view');
}
