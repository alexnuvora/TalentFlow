import test from 'node:test';
import assert from 'node:assert/strict';
import {stopTrackedReplies} from '../server/stop-tracked-replies.mjs';
const [company,client,vacancy,outbound,thread]=[1,2,3,4,5].map(n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'));
test('two actual-shaped replies produce one durable stop; repeated sync is idempotent',async()=>{
 const notes=[{company_id:company,client_id:client,note:JSON.stringify({event:'linked',outbound_id:outbound,vacancy_id:vacancy})}];
 const out={id:outbound,company_id:company,thread_id:thread,message_id:'<original@example.com>',direction:'outbound',recipients:['test@example.com'],sent_at:'2026-12-03T02:27:46Z'};
 const messages=['02:28:38','02:56:39'].map(t=>({company_id:company,thread_id:thread,direction:'inbound',sender:'test@example.com',in_reply_to:out.message_id,received_at:'2026-12-03T'+t+'Z'}));
 let posts=0;
 const rest=async(table,params,options)=>{
  if(options?.method==='POST'){assert.equal(table,'client_contact_notes');const row=JSON.parse(options.body);assert.equal(row.company_id,company);assert.equal(row.client_id,client);assert.equal(JSON.parse(row.note).event,'stopped');notes.push(row);posts++;return [{id:row.id}]}
  assert.equal(params.company_id,'eq.'+company);
  if(table==='client_contact_notes')return notes;
  if(table==='staff_email_messages')return params.direction==='eq.outbound'?[out]:messages;
  if(table==='staff_email_threads')return [{id:thread}];
  if(table==='client_external_vacancies')return [{id:vacancy}];
  throw Error('Unexpected table');
 };
 assert.equal(await stopTrackedReplies(company,rest),1);
 assert.equal(await stopTrackedReplies(company,rest),0);assert.equal(posts,1);
});
