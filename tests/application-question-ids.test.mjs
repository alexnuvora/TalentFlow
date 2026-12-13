import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

// Regression: questions stored without an id all shared the key "undefined", so typing in one filled in every other question.
const qid=(q,index)=>String(q?.id??'q'+(index+1));

test('questions without an id get distinct positional ids; existing ids are kept',()=>{
 const questions=[{question:'A'},{question:'B'},{id:'custom',question:'C'},{question:'D'}];
 const ids=questions.map(qid);
 assert.deepEqual(ids,['q1','q2','custom','q4']);
 assert.equal(new Set(ids).size,ids.length);
});

test('form and submit-application use the same fallback id rule',()=>{
 const page=read('src/pages/Careers.tsx'),edge=read('supabase/functions/submit-application/index.ts'),migration=read('supabase/migrations/20261213220000_application_question_ids.sql');
 assert.match(page,/const qid=\(q:any,index:number\)=>String\(q\?\.id\?\?'q'\+\(index\+1\)\)/);
 assert.match(page,/form\.answers\[id\]/);
 assert.doesNotMatch(page,/form\.answers\[q\.id\]/);
 assert.doesNotMatch(page,/answer\(q\.id,/);
 assert.match(edge,/answers\[q\.id\?\?'q'\+\(i\+1\)\]/);
 assert.doesNotMatch(edge,/answers\[q\.id\]/);
 assert.match(migration,/'q' \|\| t\.ord/);
});
