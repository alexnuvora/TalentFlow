import test from 'node:test';
import assert from 'node:assert/strict';
import {addWorkingDays,campaignPlan,reviewGate,planNote,londonDate} from '../src/lib/campaignPlan.mjs';
const now=Date.parse('2026-12-02T12:00Z');
const client={id:'a',company_name:'Example Ltd',status:'prospect',call_status:'not_contacted'};
const vacancy={id:'v',client_id:'a',title:'Engineer',source_url:'https://example.com/jobs',status:'verified',last_verified_at:'2026-12-01T12:00Z',expires_at:'2026-12-03T12:00Z'};
test('weekday review dates cross weekends and month boundaries',()=>{
 assert.equal(addWorkingDays('2026-12-04',3),'2026-12-09');
 assert.equal(addWorkingDays('2026-12-04',7),'2026-12-15');
 assert.equal(addWorkingDays('2026-12-31',1),'2027-01-01');
 assert.throws(()=>addWorkingDays('2026-02-30',3));
 assert.equal(londonDate(Date.parse('2026-07-01T23:30Z')),'2026-07-02');
});
test('campaign plans contain three draft-only steps and source evidence',()=>{
 const p=campaignPlan('Test','2026-12-04',[{client,vacancy}],now);
 assert.equal(p.status,'draft_only');
 assert.deepEqual(p.entries[0].steps.map(s=>s.day),[0,3,7]);
 assert.ok(p.entries[0].steps.every(s=>/prefer not to receive/.test(s.message)));
 assert.match(planNote(p,p.entries[0],'reference'),/NO AUTOMATIC SENDING/);
 assert.match(planNote(p,p.entries[0],'reference'),/stop on opt-out/);
});
test('rejects stale, excluded, duplicate and excessive targets',()=>{
 const target={client,vacancy};
 for(const targets of [[target,target],[],Array(26).fill(target),[{client:{...client,call_status:'do_not_contact'},vacancy}],[{client,vacancy:{...vacancy,status:'stale'}}]])assert.throws(()=>campaignPlan('Test','2026-12-04',targets,now));
 assert.throws(()=>campaignPlan('Test','2026-12-05',[target],now));
 assert.throws(()=>campaignPlan('Test','2026-12-01',[target],now));
});
test('pre-follow-up review fails closed on unknown checks and stops on replies, opt outs and delivery errors',()=>{
 const clear={vacancyCurrent:true,complianceConfirmed:true,inboxChecked:true};
 assert.equal(reviewGate(clear).reviewable,true);
 assert.equal(reviewGate().reviewable,false);
 for(const flag of ['replyReceived','optOut','deliveryFailure','clientExcluded'])assert.equal(reviewGate({...clear,[flag]:true}).reviewable,false);
});
