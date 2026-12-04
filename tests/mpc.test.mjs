import test from 'node:test';
import assert from 'node:assert/strict';
import {mpcEligibility,occupationMatches,mpcMatches,mpcDraft} from '../src/lib/mpc.mjs';
const now=Date.parse('2026-12-02T12:00Z'),before='2026-12-01T12:00Z';
const candidate={id:'private-candidate-id',full_name:'Private Name',email:'private@example.com',stage:'qualified',marketing_opt_in_at:before,work_seeker_terms_agreed_at:before,work_seeker_terms_version:'v1',work_seeker_terms_evidence:'Recorded agreement',consent_at:before,lawful_basis:'consent',resume_path:'private/resume.pdf',experience_summary:'Experienced HGV Class 1 driver',training_qualifications:'Class 1 licence',authorisations:'C+E',retention_review_at:'2027-01-01T00:00Z'};
const client={id:'c',company_name:'Example Ltd',status:'prospect',call_status:'not_contacted'};
const vacancy={id:'v',client_id:'c',title:'HGV Class 1 Driver',status:'verified',source_url:'https://example.com/careers',last_verified_at:before,expires_at:'2026-12-03T12:00Z'};
const checks={specificPermission:true,suitabilityReviewed:true,availabilityConfirmed:true,privacyReviewed:true};
test('eligibility fails closed on missing permission, consent, terms, CV, opt-outs and retention review',()=>{
 assert.equal(mpcEligibility(candidate,now).eligible,true);
 for(const patch of [{stage:'placed'},{marketing_opt_out_at:before},{erased_at:before},{marketing_opt_in_at:null},{work_seeker_terms_evidence:''},{consent_at:null},{lawful_basis:null},{resume_path:null},{retention_review_at:before}])assert.equal(mpcEligibility({...candidate,...patch},now).eligible,false);
});
test('occupation overlap uses explicit evidence, not candidate name or score',()=>{
 assert.deepEqual(occupationMatches(candidate,vacancy.title),['HGV driving']);
 assert.deepEqual(occupationMatches({...candidate,experience_summary:'',training_qualifications:'',authorisations:'',full_name:'HGV driver',score:100},vacancy.title),[]);
 assert.deepEqual(occupationMatches(candidate,'Software developer'),[]);
});
test('matching excludes stale, unrelated and suppressed employer records',()=>{
 assert.equal(mpcMatches(candidate,[client],[vacancy],now).length,1);
 assert.equal(mpcMatches(candidate,[{...client,call_status:'do_not_contact'}],[vacancy],now).length,0);
 assert.equal(mpcMatches(candidate,[client],[{...vacancy,status:'stale'}],now).length,0);
 assert.equal(mpcMatches(candidate,[client],[{...vacancy,title:'Accountant'}],now).length,0);
});
test('draft requires specific review and never emits candidate identifiers or CV details',()=>{
 for(const key of Object.keys(checks))assert.throws(()=>mpcDraft(candidate,client,vacancy,{...checks,[key]:false},now));
 assert.throws(()=>mpcDraft({...candidate,marketing_opt_out_at:before},client,vacancy,checks,now));
 const draft=mpcDraft(candidate,client,vacancy,checks,now);
 assert.match(draft.message,/HGV Class 1 Driver/);
 assert.match(draft.message,/prefer not to receive/);
 assert.doesNotMatch(JSON.stringify(draft),/Private Name|private@example.com|private-candidate-id|private\/resume.pdf|Class 1 licence/);
});
