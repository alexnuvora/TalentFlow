import test from 'node:test';
import assert from 'node:assert/strict';
import {hiringRole,namedHiringContacts,technicalVerification} from '../src/lib/namedHiringContacts.mjs';
const now=Date.parse('2026-12-04T12:00:00Z'),domain='example.co.uk';
const source={uri:'https://example.co.uk/team',last_seen_on:'2026-11-30',still_on_page:true};
const row={type:'personal',provenance:'found',first_name:'Test',last_name:'Person',position:'Head of Talent Acquisition',value:'test.person@example.co.uk',sources:[source],confidence:90};
const payload=emails=>({data:{domain,emails}});
test('role classification prioritizes relevant leadership without claiming authority',()=>{
 assert.equal(hiringRole('Head of Talent Acquisition').priority,3);assert.equal(hiringRole('HR Director').priority,2);assert.equal(hiringRole('Recruiter').priority,1);
 for(const title of ['Sales Manager','Former HR Director','Recruitment intern','Assistant to HR Director'])assert.equal(hiringRole(title),null);
});
test('requires named contacts with explicitly found address and recent official source',()=>{
 const rows=namedHiringContacts(payload([row,row,{...row,provenance:'inferred'},{...row,provenance:undefined},{...row,value:'jobs@example.co.uk'},{...row,value:'person@gmail.com'},{...row,last_name:''},{...row,position:'Sales Director'},{...row,sources:[{...source,uri:'https://example.co.uk.evil.test/team'}]},{...row,sources:[{...source,still_on_page:false}]},{...row,sources:[{...source,last_seen_on:'2026-01-01'}]}]),domain,now);
 assert.equal(rows.length,1);assert.equal(rows[0].address,row.value);assert.equal(rows[0].authority,'unconfirmed');assert.equal(rows[0].status,'review_required');
});
test('domain mismatch and absent or inferred provenance cannot produce named contacts',()=>{
 assert.deepEqual(namedHiringContacts({data:{domain:'another.example',emails:[row]}},domain,now),[]);
 assert.deepEqual(namedHiringContacts(payload([{...row,provenance:'inferred'},{...row,provenance:undefined}]),domain,now),[]);
});
test('accept-all, unknown or missing flags never become valid deliverability',()=>{
 const d={email:row.value,status:'valid',accept_all:false,disposable:false,webmail:false};
 assert.equal(technicalVerification({data:d},row.value).deliverability,'provider_valid');
 for(const override of [{status:'accept_all'},{status:'unknown'},{accept_all:true},{accept_all:undefined},{disposable:true},{webmail:true}])assert.equal(technicalVerification({data:{...d,...override}},row.value).deliverability,'unconfirmed');
 assert.equal(technicalVerification({data:{...d,email:'other@example.co.uk'}},row.value),null);
 assert.equal(technicalVerification({data:d},row.value).permissionToContact,false);
});
