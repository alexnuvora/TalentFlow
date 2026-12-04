import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewContact,contactResearchNote} from '../src/lib/contactResearch.mjs';
const input={name:'Recruitment team',role_title:'Hiring enquiries',email:'jobs@example.com',phone:'0161 123 4567',source_url:'https://www.example.com/careers',evidence:'The employer careers page publishes both recruitment channels.',confirmed:true};
test('reviewed first party contact evidence remains research only',()=>{
 const r=reviewContact(input,'https://example.com');
 assert.equal(r.email,'jobs@example.com');
 const note=contactResearchNote(r);
 assert.match(note,/not contact consent/);
 assert.match(note,/Authority: unknown/);
 assert.match(note,/https:\/\/www.example.com\/careers/);
});
test('rejects unreviewed, missing or off-domain evidence and personal addresses',()=>{
 for(const override of [{confirmed:false},{source_url:'https://example.com.evil.test/contact'},{source_url:'javascript:alert(1)'},{email:'someone@gmail.com'},{email:'jobs@other.com'},{evidence:'short'},{email:'',phone:''},{phone:'123'}])assert.throws(()=>reviewContact({...input,...override},'example.com'));
 assert.throws(()=>reviewContact(input,''));
});
test('contact phone is optional and company subdomains are accepted',()=>{
 assert.equal(reviewContact({...input,phone:'',email:'jobs@hr.example.com',source_url:'https://careers.example.com/jobs'},'www.example.com').phone,null);
});
