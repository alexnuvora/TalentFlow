import test from 'node:test';
import assert from 'node:assert/strict';
import {executionKey,eventId,slotId,executionStatus,prepareExecution,dispatchWindow,followupReviewDates,sameApproval,DAILY_LIMIT} from '../src/lib/campaignExecution.mjs';
const now=Date.parse('2026-12-02T12:00:00Z');
const client={id:'client',company_name:'Example Ltd',status:'prospect',call_status:'not_contacted',email:'jobs@example.com',pecr_subscriber_type:'corporate',email_marketing_basis:'legitimate_interests',email_marketing_assessed_at:'2026-12-01T12:00:00Z',email_marketing_evidence:'Corporate subscriber and business contact verified'};
const vacancy={id:'vacancy',client_id:'client',title:'Engineer',status:'verified',source_url:'https://example.com/jobs',last_verified_at:'2026-12-01T12:00:00Z',expires_at:'2026-12-03T12:00:00Z'};
test('immutable execution claims and daily slots have unique deterministic keys',()=>{
 const key=executionKey('tenant','client','vacancy');
 assert.equal(key,executionKey('tenant','client','vacancy'));
 assert.notEqual(key,executionKey('other','client','vacancy'));
 assert.notEqual(eventId(key,'claimed'),eventId(key,'sent'));
 assert.equal(new Set(Array.from({length:DAILY_LIMIT},(_,i)=>slotId('tenant','2026-12-02',i+1))).size,10);
 assert.notEqual(slotId('tenant','2026-12-02',1),slotId('tenant','2026-12-03',1));
});
test('claims never clear automatically and stops take precedence',()=>{
 assert.equal(executionStatus([]),'draft');
 assert.equal(executionStatus([{event:'approved'}]),'approved');
 assert.equal(executionStatus([{event:'approved'},{event:'claimed'}]),'reconciliation_required');
 assert.equal(executionStatus([{event:'claimed'},{event:'sent'}]),'sent');
 assert.equal(executionStatus([{event:'sent'},{event:'stopped'}]),'stopped');
});
test('execution requires current evidence, primary email and corporate marketing assessment',()=>{
 const d=prepareExecution(client,vacancy,now);
 assert.equal(d.recipient,'jobs@example.com');
 assert.match(d.message,/prefer not to receive/);
 for(const c of [{...client,pecr_subscriber_type:'individual'},{...client,email_marketing_basis:'solicited'},{...client,email_marketing_assessed_at:'2027-01-01'},{...client,email:'invalid'},{...client,call_status:'do_not_contact'}])assert.throws(()=>prepareExecution(c,vacancy,now));
 assert.throws(()=>prepareExecution(client,{...vacancy,status:'stale'},now));
 assert.equal(sameApproval(d,{...d}),true);
 assert.equal(sameApproval(d,{...d,recipient:'other@example.com'}),false);
});
test('UK weekday sending window and actual-date review scheduling',()=>{
 assert.equal(dispatchWindow(now),true);
 assert.equal(dispatchWindow(Date.parse('2026-12-05T12:00:00Z')),false);
 assert.equal(dispatchWindow(Date.parse('2026-07-01T08:00:00Z')),true);
 assert.equal(dispatchWindow(Date.parse('2026-07-01T16:00:00Z')),false);
 assert.deepEqual(followupReviewDates('2026-12-02T12:00:00Z'),['2026-12-07','2026-12-11']);
});
