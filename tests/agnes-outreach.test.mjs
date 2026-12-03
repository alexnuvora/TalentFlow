import test from 'node:test';
import assert from 'node:assert/strict';
import {agnesConfigured,agnesReadiness,outreachContext as edgeContext,validateOutreach as edgeValidate} from '../supabase/functions/_shared/intelligence-outreach.mjs';
import {outreachContext,validateOutreach} from '../src/lib/outreachDraft.mjs';
test('outreach accepts only the approved Agnes text endpoint and configured text models',()=>{
 for(const model of ['agnes-2.5-flash','agnes-3.0-flash','agnes-2.5-pro'])assert.equal(agnesConfigured('https://apihub.agnes-ai.com/v1/',model,'test-key'),true);
 for(const base of ['https://api.openai.com/v1','https://apihub.agnes-ai.com.evil.invalid/v1','http://apihub.agnes-ai.com/v1','https://apihub.agnes-ai.com/v1?x=1'])assert.equal(agnesConfigured(base,'agnes-2.5-flash','test-key'),false);
 for(const model of ['gpt-4o','agnes-video-2.5-flash','agnes-image-2.5-flash',''])assert.equal(agnesConfigured('https://apihub.agnes-ai.com/v1',model,'test-key'),false);
 assert.equal(agnesConfigured('https://apihub.agnes-ai.com/v1','agnes-2.5-flash',''),false);
});
test('edge and gateway use equivalent evidence and draft validation',()=>{
 const now=Date.parse('2026-12-02T12:00Z'),client={id:'c',company_name:'Example Ltd',status:'prospect',call_status:'not_contacted'},vacancy={client_id:'c',title:'Engineer',location:'Manchester',source_url:'https://example.com/jobs',status:'verified',last_verified_at:'2026-12-01T12:00Z',expires_at:'2026-12-03T12:00Z'};
 const context=outreachContext(client,vacancy,'direct',now);
 assert.deepEqual(edgeContext(client,vacancy,'direct',now),context);
 const output={body:'Hello, I noticed Example Ltd advertised an Engineer position and wondered whether recruitment is still ongoing. Would a brief conversation about recruitment support be useful?'};
 assert.deepEqual(edgeValidate(output,context),validateOutreach(output,context));
 assert.throws(()=>edgeContext(client,{...vacancy,status:'removed'},'direct',now));
});

test('Agnes readiness is configuration-only and never exposes a credential or claims a live test',()=>{
 const settings={base:'https://apihub.agnes-ai.com/v1',model:'agnes-2.5-flash',key:'secret-test-key',approved:true};
 const ready=agnesReadiness(settings);
 assert.deepEqual(ready,{configured:true,feature_approved:true,ready:true,live_request_tested:false});
 assert.doesNotMatch(JSON.stringify(ready),/secret-test-key/);
 assert.deepEqual(agnesReadiness({...settings,governance:false}),ready);
 for(const patch of [{approved:false},{base:'https://api.openai.com/v1'},{key:''}])assert.equal(agnesReadiness({...settings,...patch}).ready,false);
});

test('internal fixture prompts and drafts are unmistakably synthetic in both validators',()=>{
 const now=Date.parse('2026-12-02T12:00Z'),client={id:'c',company_name:'Vorlen Internal Workflow Test — NOT A REAL CLIENT',status:'prospect',call_status:'not_contacted'},vacancy={client_id:'c',title:'TEST ONLY — Software Engineer',source_type:'internal_test',source_url:'https://vorlen-workflow-test.invalid/fixture/20261203',status:'verified',last_verified_at:'2026-12-01T12:00Z',expires_at:'2026-12-03T12:00Z'};
 const context=outreachContext(client,vacancy,'direct',now);
 assert.equal(context.internalTest,true);assert.deepEqual(edgeContext(client,vacancy,'direct',now),context);
 const output={body:'Hello, this is an internal test for Vorlen Internal Workflow Test — NOT A REAL CLIENT and TEST ONLY — Software Engineer. No actual vacancy exists. This sample is solely for testing the recruitment workflow.'};
 const result=validateOutreach(output,context);assert.match(result.message,/^INTERNAL TEST ONLY/);assert.deepEqual(edgeValidate(output,context),result);
 assert.throws(()=>validateOutreach({body:output.body.replace('No actual vacancy exists.','')},context));
 assert.throws(()=>outreachContext(client,{...vacancy,source_type:'web'},'direct',now));
});
