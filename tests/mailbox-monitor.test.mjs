import test from 'node:test';
import assert from 'node:assert/strict';
import {trackingEvents,deterministicStopId,classifyInbound,monitorDecision} from '../src/lib/mailboxMonitor.mjs';
const company_id='00000000-0000-0000-0000-000000000001',client_id='00000000-0000-0000-0000-000000000002',outbound_id='00000000-0000-0000-0000-000000000003',vacancy_id='00000000-0000-0000-0000-000000000004';
const link={company_id,client_id,outbound_id,vacancy_id};
const row=(event,override={})=>({company_id,client_id,note:JSON.stringify({outbound_id,vacancy_id,event,...override})});
const now=Date.parse('2026-12-02T12:00Z');
const outbound={company_id,direction:'outbound',thread_id:'thread',message_id:'<first@example.com>',recipients:['jobs@example.com'],sent_at:'2026-12-01T09:00Z'};
const inbound={company_id,direction:'inbound',thread_id:'other',sender:'jobs@example.com',references_header:'<earlier@example.com> <first@example.com>',received_at:'2026-12-02T11:00Z'};
const base={link,client:{id:client_id,company_name:'Example Ltd',status:'prospect',call_status:'not_contacted'},vacancy:{id:vacancy_id,client_id,title:'Engineer',status:'verified',source_url:'https://example.com/jobs',last_verified_at:'2026-12-01T12:00Z',expires_at:'2026-12-03T12:00Z'},outbound,mailbox:{is_active:true,last_synced_at:'2026-12-02T11:59Z'},now,scanComplete:true};
test('append-only tracking events are deduplicated and stops are permanent regardless of ordering',()=>{
 const links=trackingEvents([row('stopped'),row('linked'),row('linked')]);
 assert.equal(links.length,1);assert.equal(links[0].stopped,true);
 assert.equal(trackingEvents([row('linked'),row('linked',{vacancy_id:client_id})])[0].conflict,true);
 assert.equal(trackingEvents([row('stopped')]).length,0);
 assert.match(deterministicStopId(link),/^[a-f0-9]{8}-[a-f0-9]{4}-5[a-f0-9]{3}-a[a-f0-9]{3}-[a-f0-9]{12}$/);
 assert.equal(deterministicStopId(link),deterministicStopId({...link,vacancy_id:client_id}));
 assert.notEqual(deterministicStopId(link),deterministicStopId({...link,company_id:client_id}));
});
test('cross-thread references, automatic replies and delivery failures stop conservatively',()=>{
 assert.equal(classifyInbound(outbound,inbound),'linked_inbound');
 assert.equal(classifyInbound(outbound,{...inbound,raw_headers:{'Auto-Submitted':'auto-replied'}}),'automatic_response');
 assert.equal(classifyInbound(outbound,{...inbound,sender:'mailer-daemon@example.com'}),'possible_delivery_failure');
 assert.equal(classifyInbound(outbound,{...inbound,company_id:client_id}),null);
 assert.equal(monitorDecision({...base,inbound:[inbound]}).state,'stopped');
 assert.equal(monitorDecision({...base,inbound:[{...inbound,raw_headers:{'Auto-Submitted':'auto-replied'}}]}).classification,'automatic_response');
});
test('incomplete scans and conflicting links never clear for review; detected stops override incomplete scans',()=>{
 assert.equal(monitorDecision({...base,scanComplete:false}).state,'held');
 assert.equal(monitorDecision({...base,link:{...link,conflict:true}}).state,'held');
 assert.equal(monitorDecision({...base,scanComplete:false,inbound:[inbound]}).state,'stopped');
 assert.equal(monitorDecision(base).state,'review_only');
 assert.equal(monitorDecision({...base,link:{...link,stopped:true}}).state,'stopped');
});
