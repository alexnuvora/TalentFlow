import test from 'node:test';
import assert from 'node:assert/strict';
import {nextMailboxBatch,replyReferences} from '../server/mailbox-sync-helpers.mjs';
test('mailbox backlog is consumed in ascending UID order with no skipped older mail',()=>{
 const ids=Array.from({length:205},(_,i)=>i+2).reverse().join(' ');
 const a=nextMailboxBatch(ids,1);assert.equal(a.uids[0],2);assert.equal(a.uids.at(-1),101);assert.equal(a.pending,true);
 const b=nextMailboxBatch(ids,101);assert.equal(b.uids[0],102);assert.equal(b.uids.at(-1),201);assert.equal(b.pending,true);
 const c=nextMailboxBatch(ids,201);assert.deepEqual(c.uids,[202,203,204,205,206]);assert.equal(c.pending,false);
});
test('reply references prioritise exact original identifiers, never subjects',()=>{
 assert.deepEqual(replyReferences('<direct@example.com>','<first@example.com> <direct@example.com>'),['<direct@example.com>','<first@example.com>']);assert.deepEqual(replyReferences(null,'untrusted subject'),[]);
});
