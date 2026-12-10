import test from 'node:test';
import assert from 'node:assert/strict';
import {enquirySubmissionAllowed,enquiryFailureMessage} from '../src/lib/publicEnquiry.mjs';
test('only live domains or explicitly local fixture backends can submit enquiries',()=>{
 const prod='https://production.supabase.co',fixture='https://vorlen-test.invalid';
 for(const origin of ['https://vorlen.co.uk','https://www.vorlen.co.uk'])assert.equal(enquirySubmissionAllowed(origin,prod),true);
 for(const origin of ['https://preview.vercel.app','https://vorlen.co.uk.attacker.test','http://vorlen.co.uk','http://localhost:4173','null'])assert.equal(enquirySubmissionAllowed(origin,prod),false);
 assert.equal(enquirySubmissionAllowed('http://127.0.0.1:4173',prod,true),false);
 assert.equal(enquirySubmissionAllowed('http://127.0.0.1:4173',fixture,true),true);
 assert.equal(enquirySubmissionAllowed('http://localhost:4173','http://127.0.0.1:54321',true),true);
 assert.equal(enquirySubmissionAllowed('https://preview.vercel.app',fixture,true),false);
 assert.equal(enquirySubmissionAllowed('https://vorlen.co.uk',prod,true),false);
});
test('enquiry errors use bounded server messages and a safe fallback',async()=>{
 assert.equal(await enquiryFailureMessage({error:'Test failure'},null),'Test failure');
 assert.equal(await enquiryFailureMessage(null,{context:new Response(JSON.stringify({error:'Please wait before retrying.'}),{status:429})}),'Please wait before retrying.');
 for(const bad of [null,{error:'x'.repeat(301)},{error:{}},{ok:true}])assert.match(await enquiryFailureMessage(bad,null),/Unable to send/);
 assert.match(await enquiryFailureMessage(null,{context:new Response('invalid JSON',{status:500})}),/Unable to send/);
});
