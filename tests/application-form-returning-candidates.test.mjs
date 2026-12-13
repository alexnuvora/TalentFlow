import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('application form has two steps, does not require a CV and does not ask for the postal address or age record',()=>{
 const page=read('src/pages/Careers.tsx');
 assert.match(page,/const progressLabels=\['Your details','Finish & submit'\]/);
 assert.match(page,/setStep\(s=>Math\.min\(2,s\+1\)\)/);
 assert.doesNotMatch(page,/Upload your CV to continue/);
 assert.doesNotMatch(page,/<input required type="file"/);
 assert.match(page,/No CV attached/);
 assert.match(page,/data\?\.ok&&\(data\.application_id\|\|data\.received\)/);
 assert.doesNotMatch(page,/Postal address <small>/);
 assert.doesNotMatch(page,/<label>Age record/);
 assert.match(page,/Complete my record/);
});

test('returning candidates can apply without their record being exposed, changed or credited to a partner',()=>{
 const edge=read('supabase/functions/submit-application/index.ts');
 assert.doesNotMatch(edge,/Please contact the recruitment team to apply using your existing record/);
 assert.match(edge,/const existing=!!candidate/);
 assert.match(edge,/if\(resume\?\.size&&!existing\)/);
 assert.match(edge,/if\(partnerReferral&&!existing\)/);
 assert.match(edge,/application_id:existing\?null:ar\.data\.id/);
 assert.match(edge,/portal_url:existing\?null:await portal\(db,candidate\.id\)/);
 assert.match(edge,/if\(duplicate\.data\)return json\(\{ok:true,received:true,mode:job\.application_mode\}\)/);
 assert.match(edge,/existing_candidate_record:existing/);
 assert.match(edge,/unverified_identity:existing/);
 assert.match(edge,/cv_supplied_not_attached:existing&&!!resume\?\.size/);
 assert.doesNotMatch(edge,/from\('candidates'\)\.update\(\{(?!resume_path)/);
});

test('postal address and age record are collected after applying, validated, and never silently defaulted',()=>{
 const edge=read('supabase/functions/submit-application/index.ts'),portal=read('supabase/functions/candidate-portal/index.ts'),ui=read('src/pages/CandidatePortal.tsx'),staff=read('src/pages/Candidates.tsx');
 // Application no longer requires them, but still validates them when they are supplied.
 assert.doesNotMatch(edge,/for\(const k of \['job_id','full_name','email','postal_address','age_band'\]\)/);
 assert.match(edge,/for\(const k of \['job_id','full_name','email'\]\)/);
 assert.match(edge,/Date of birth is required for work-seekers under 22/);
 assert.match(edge,/under_22:ageBand\?ageBand==='under_22':null/);
 // Candidate portal can record them with validation.
 assert.match(portal,/under_22,date_of_birth/);
 assert.match(portal,/Enter a valid date of birth for someone under 22\./);
 assert.match(portal,/agePatch=\{under_22:false,date_of_birth:null\}/);
 assert.match(ui,/Complete your record/);
 assert.match(ui,/<option value="22_or_over">22 or over<\/option>/);
 // Staff never see an unanswered age record pre-filled as '22 or over'.
 assert.match(staff,/age_band:r\.under_22===true\?'under_22':r\.under_22===false\?'22_or_over':''/);
 assert.match(staff,/Record particulars incomplete/);
});

test('client introduction is still blocked until the work-seeker record particulars are complete',()=>{
 const dirs=[new URL('../supabase/',import.meta.url),new URL('../supabase/migrations/',import.meta.url)];
 const gate=dirs.flatMap(dir=>readdirSync(dir).filter(f=>f.endsWith('.sql')).map(f=>new URL(f,dir))).filter(file=>readFileSync(file,'utf8').includes('Required work-seeker record particulars are incomplete'));
 assert.ok(gate.length>0,'SQL in the repository must enforce the work-seeker record gate before client introduction');
});

test('application funnel events are wired through the form, API and database migration',()=>{
 const page=read('src/pages/Careers.tsx'),migration=read('supabase/migrations/20261213170000_application_funnel_analytics.sql');
 for(const event of ['application_details_completed','application_submit_attempted','application_submit_failed']){
  assert.ok(page.includes(event),event+' tracked in the form');
  assert.ok(migration.includes(event),event+' accepted by the database');
 }
 assert.match(page,/import\.meta\.env\.PROD/);
});
