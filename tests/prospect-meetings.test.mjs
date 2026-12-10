import test from 'node:test';
import assert from 'node:assert/strict';
import {londonLocal,validateOutcome,latestOutcomes,meetingConflict,calendarFile,conversionMetrics} from '../src/lib/prospectMeetings.mjs';
const now=Date.parse('2026-12-02T12:00Z');
const client={id:'client-a',company_name:'Example Ltd',status:'prospect',call_status:'not_contacted'};
const input={kind:'meeting_confirmed',start:'2026-12-03T14:00',duration:30,mode:'video',evidence:'Employer confirmed time by email.',confirmed:true,agreed:true};
const row=(id,client_id,note)=>({id,client_id,note:JSON.stringify(note)});
test('UK time conversion rejects invalid and ambiguous DST times',()=>{
 assert.equal(londonLocal('2026-07-01T14:00'),'2026-07-01T13:00:00.000Z');
 assert.equal(londonLocal('2026-12-03T14:00'),'2026-12-03T14:00:00.000Z');
 assert.throws(()=>londonLocal('2026-03-29T01:30'));
 assert.throws(()=>londonLocal('2026-10-25T01:30'));
 assert.throws(()=>londonLocal('2026-02-30T14:00'));
});
test('confirmed meetings need specific agreement and valid future slot',()=>{
 const m=validateOutcome(input,client,now);
 assert.equal(m.end,'2026-12-03T14:30:00.000Z');
 for(const patch of [{confirmed:false},{agreed:false},{duration:90},{evidence:'short'},{start:'2026-12-01T14:00'}])assert.throws(()=>validateOutcome({...input,...patch},client,now));
 assert.throws(()=>validateOutcome(input,{...client,call_status:'do_not_contact'},now));
});
test('calendar exports confirmed events only and prevents newline injection',()=>{
 const m=validateOutcome(input,client,now);
 const ics=calendarFile({...client,company_name:'Example Ltd\r\nATTENDEE:bad@example.com'},m,now);
 assert.match(ics,/DTSTART:20261203T140000Z/);
 assert.match(ics,/DTEND:20261203T143000Z/);
 assert.doesNotMatch(ics,/\r\nATTENDEE:/);
 assert.throws(()=>calendarFile(client,{...m,kind:'meeting_proposed'},now));
});
test('latest outcomes and conflict checks distinguish cancelled meetings',()=>{
 const m=validateOutcome(input,client,now);
 const records=[row('1','client-b',m)];
 assert.equal(meetingConflict(m,latestOutcomes(records),client.id),true);
 records.push(row('2','client-b',{kind:'meeting_cancelled',at:'2026-12-02T13:00:00.000Z'}));
 assert.equal(meetingConflict(m,latestOutcomes(records),client.id),false);
});
test('conversion counts unique clients rather than notes, and excludes nonaccepted prospects',()=>{
 const exec=[row('1','a',{event:'approved'}),row('2','a',{event:'sent',provider_id:'provider-1',accepted_at:'2026-12-02T10:00Z'}),row('3','a',{event:'sent',provider_id:'provider-2',accepted_at:'2026-12-02T11:00Z'}),row('4','b',{event:'approved'})];
 const outcomes=[row('5','a',{kind:'meeting_confirmed'}),row('6','a',{kind:'meeting_completed'}),row('7','b',{kind:'interested'})];
 assert.deepEqual(conversionMetrics(exec,outcomes,[{id:'a',terms_accepted_at:'2026-01-01'},{id:'b',terms_accepted_at:'2026-01-01'}]),{approved_clients:2,provider_accepted_clients:1,engaged_clients:1,ever_confirmed_meeting_clients:1,completed_meeting_clients:1,clients_with_terms:1});
});
