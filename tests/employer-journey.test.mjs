import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validAnalyticsEvent} from '../src/lib/siteConsent.mjs';
const read=p=>readFileSync(p,'utf8');
const sql=read('supabase/migrations/20261215060000_employer_journey.sql');
test('consented employer funnel has matching event names in the database and owner view',()=>{
 for(const event of ['employer_form_start','employer_form_exit','employer_submit_error','employer_submit_attempt','employer_validation_error','employer_enquiry']){
  for(const page of ['/','/employers','/contact']){
   const input={event,page,source:'facebook'};
   assert.equal(validAnalyticsEvent(input),true);
   assert.equal(validAnalyticsEvent({...input,email:'someone@example.org'}),false);
   assert.equal(validAnalyticsEvent({...input,page:'/careers'}),false);
  }
  assert.ok(sql.includes("'"+event+"'"));
  assert.ok(read('src/pages/WebsiteAnalytics.tsx').includes(event));
 }
 assert.doesNotMatch(read('api/site-analytics.mjs'),/employer_enquiry'\?'/);
});
test('vacancy review is protected, attributed and requires a server reference',()=>{
 const form=read('src/components/VacancyReview.tsx');
 for(const token of ['enquirySubmissionAllowed','getPublicAttribution','public-enquiry','data.reference.trim()','lock.current','journey.failed()','disabled={busy||blocked}'])assert.ok(form.includes(token));
 for(const page of ['Landing','EmployersReference'])assert.match(read('src/pages/'+page+'.tsx'),/<VacancyReview/);
 assert.doesNotMatch(form,/tel:|type="tel"|reviewCount/);
});
test('CRM associations stay within the employer workspace',()=>{
 assert.match(sql,/security invoker/i);
 assert.match(sql,/new.reason <> 'employer'/);
 assert.match(sql,/c.company_id=/);
 assert.doesNotMatch(sql,/grant .* to anon/i);
});
