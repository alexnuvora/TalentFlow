import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {enquirySubmissionAllowed} from '../src/lib/publicEnquiry.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('candidate application preview and local production backend are blocked before submission',()=>{
 const page=read('src/pages/Careers.tsx'),api=read('src/lib/api.ts');
 assert.match(page,/if\(submitting\|\|previewBlocked\)return/);
 assert.match(page,/fieldset className="form-step" disabled=\{previewBlocked\}/);
 assert.match(page,/disabled=\{submitting\|\|previewBlocked\}/);
 assert.match(api,/submitApplication\(form:FormData\)\{if\(!enquirySubmissionAllowed/);
 assert.equal(enquirySubmissionAllowed('https://preview.vercel.app','https://production.supabase.co'),false);
 assert.equal(enquirySubmissionAllowed('http://127.0.0.1:4173','https://production.supabase.co',true),false);
 assert.equal(enquirySubmissionAllowed('https://www.vorlen.co.uk','https://production.supabase.co'),true);
});
test('candidate edge origin policy executes before request parsing or storage access',()=>{
 const edge=read('supabase/functions/submit-application/index.ts');
 assert.match(edge,/new Set\(\['https:\/\/www\.vorlen\.co\.uk','https:\/\/vorlen\.co\.uk'\]\)/);
 assert.ok(edge.indexOf('if(!originAllowed)return json')<edge.indexOf('await req.formData()'));
 assert.ok(edge.indexOf('if(!originAllowed)return json')<edge.indexOf('const db=createClient'));
 assert.doesNotMatch(edge,/'Access-Control-Allow-Origin':'\*'/);
 assert.match(edge,/privacy_notice_version:'2026-11-28'/);
});
