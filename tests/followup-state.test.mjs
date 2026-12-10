import test from 'node:test';
import assert from 'node:assert/strict';
import {linkedReply,followupState} from '../src/lib/followupState.mjs';
const now=Date.parse('2026-12-02T12:00Z');
const client={id:'a',company_name:'Example Ltd',status:'prospect',call_status:'not_contacted'};
const vacancy={id:'v',client_id:'a',title:'Engineer',source_url:'https://example.com/jobs',status:'verified',last_verified_at:'2026-12-01T12:00Z',expires_at:'2026-12-03T12:00Z'};
const outbound={company_id:'tenant-a',direction:'outbound',thread_id:'thread-a',message_id:'<first@example.com>',recipients:['jobs@example.com'],sent_at:'2026-12-01T09:00Z'};
const inbound={company_id:'tenant-a',direction:'inbound',thread_id:'thread-a',sender:'jobs@example.com',received_at:'2026-12-02T11:00Z'};
const mailbox={is_active:true,last_synced_at:'2026-12-02T11:58Z'};
const base={client,vacancy,outbound,mailbox,now};
test('reply matching requires tenant, chronology and message references or participant plus thread',()=>{
 assert.equal(linkedReply(outbound,inbound),true);
 assert.equal(linkedReply(outbound,{...inbound,company_id:'tenant-b'}),false);
 assert.equal(linkedReply(outbound,{...inbound,received_at:'2026-11-30T09:00Z'}),false);
 assert.equal(linkedReply(outbound,{...inbound,sender:'someone@other.test'}),false);
 assert.equal(linkedReply(outbound,{...inbound,thread_id:'other',sender:'mailer@example.com',in_reply_to:outbound.message_id}),true);
 assert.equal(linkedReply(outbound,{...inbound,thread_id:'other',references_header:'<previous@example.com> '+outbound.message_id}),true);
});
test('follow-up checks stop on any linked inbound, suppression, delivery failure or manual stop',()=>{
 for(const patch of [{inbound:[inbound]},{suppressed:true},{manualStopped:true},{outbound:{...outbound,delivery_status:'bounced'}},{client:{...client,call_status:'do_not_contact'}}])assert.equal(followupState({...base,...patch}).state,'stopped');
});
test('fail closed for stale mailbox, missing sent email, stale evidence and invalid message ID',()=>{
 for(const patch of [{mailbox:null},{mailbox:{...mailbox,last_synced_at:'2026-12-02T11:50Z'}},{mailbox:{...mailbox,last_sync_error:'error'}},{vacancy:{...vacancy,status:'stale'}}])assert.equal(followupState({...base,...patch}).state,'held');
 assert.equal(followupState({...base,outbound:null}).state,'awaiting_initial');
 assert.equal(followupState({...base,outbound:{...outbound,message_id:'invalid'}}).state,'awaiting_initial');
 const state=followupState(base);
 assert.equal(state.state,'review_only');assert.deepEqual(state.dates,['2026-12-04','2026-12-10']);
});
