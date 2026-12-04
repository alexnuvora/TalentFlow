import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyOpportunity,draftIntroduction,safeSource} from '../src/lib/recruitmentIntelligence.mjs';
const now=Date.parse('2026-12-02T12:00:00Z');
const client={id:'c1',company_name:'Example Engineering Ltd',status:'prospect',call_status:'not_contacted'};
const signal={id:'v1',client_id:'c1',title:'Electrical Design Engineer',source_url:'https://example.com/careers/engineer',status:'verified',last_verified_at:'2026-12-01T12:00:00Z',expires_at:'2026-12-03T12:00:00Z'};
test('fresh, recorded vacancy is prioritised without implying consent',()=>{
 assert.equal(classifyOpportunity(client,[signal],now).stage,'verified');
 assert.equal(classifyOpportunity(client,[],now).stage,'research');
 assert.equal(classifyOpportunity(client,[{...signal,expires_at:'2026-12-02T12:00:00Z'}],now).stage,'recheck');
 assert.equal(classifyOpportunity(client,[{...signal,last_verified_at:'2026-12-03T12:00:00Z'}],now).stage,'recheck');
});
test('invalid URLs and removed evidence never qualify',()=>{
 for(const url of ['javascript:alert(1)','data:text/html,test','https://user:pass@example.com','not a URL']){
  assert.equal(safeSource(url),null);
  assert.equal(classifyOpportunity(client,[{...signal,source_url:url}],now).stage,'research');
 }
 assert.equal(classifyOpportunity(client,[{...signal,status:'removed'}],now).stage,'research');
});
test('excluded records cannot generate introductions',()=>{
 for(const call_status of ['do_not_contact','do_not_call','not_interested','wrong_number']){
  const blocked={...client,call_status};
  assert.equal(classifyOpportunity(blocked,[signal],now).stage,'excluded');
  assert.equal(draftIntroduction(blocked,signal,now),null);
 }
 for(const status of ['closed','paused'])assert.equal(draftIntroduction({...client,status},signal,now),null);
});
test('draft is factual, includes an opt-out and does not claim a candidate or consent',()=>{
 const draft=draftIntroduction(client,signal,now);
 assert.match(draft.subject,/Electrical Design Engineer/);
 assert.match(draft.message,/Example Engineering Ltd/);
 assert.match(draft.message,/prefer not to receive further messages/);
 assert.equal(draftIntroduction(client,{...signal,expires_at:'invalid'},now),null);
 assert.equal(draftIntroduction(client,{...signal,title:''},now),null);
});
