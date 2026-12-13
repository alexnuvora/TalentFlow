import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('application form has two steps and does not require a CV',()=>{
 const page=read('src/pages/Careers.tsx');
 assert.match(page,/const progressLabels=\['Your details','Finish & submit'\]/);
 assert.match(page,/setStep\(s=>Math\.min\(2,s\+1\)\)/);
 assert.doesNotMatch(page,/Upload your CV to continue/);
 assert.doesNotMatch(page,/<input required type="file"/);
 assert.match(page,/No CV attached/);
 assert.match(page,/data\?\.ok&&\(data\.application_id\|\|data\.received\)/);
});

test('returning candidates can apply without their record being exposed, changed or credited to a partner',()=>{
 const edge=read('supabase/functions/submit-application/index.ts');
 assert.doesNotMatch(edge,/Please contact the recruitment team to apply using your existing record/);
 assert.match(edge,/const existing=!!candidate/);
 // CV, partner attribution and portal access are only used for records created by this request.
 assert.match(edge,/if\(resume\?\.size&&!existing\)/);
 assert.match(edge,/if\(partnerReferral&&!existing\)/);
 assert.match(edge,/application_id:existing\?null:ar\.data\.id/);
 assert.match(edge,/portal_url:existing\?null:await portal\(db,candidate\.id\)/);
 // Duplicate applications to the same job never return a record id or portal link.
 assert.match(edge,/if\(duplicate\.data\)return json\(\{ok:true,received:true,mode:job\.application_mode\}\)/);
 // Staff can see that the identity was unverified and that a CV was supplied but not attached.
 assert.match(edge,/existing_candidate_record:existing/);
 assert.match(edge,/unverified_identity:existing/);
 assert.match(edge,/cv_supplied_not_attached:existing&&!!resume\?\.size/);
 // The existing candidate row is never updated from submitted form fields.
 assert.doesNotMatch(edge,/from\('candidates'\)\.update\(\{(?!resume_path)/);
});
