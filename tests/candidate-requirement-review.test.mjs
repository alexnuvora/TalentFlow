import test from 'node:test';
import assert from 'node:assert/strict';
import {requirementContext,requirementPrompt,validateRequirements,evidenceReview,coverageSummary} from '../src/lib/candidateRequirementReview.mjs';
import {readFileSync} from 'node:fs';
const context=requirementContext({title:'Engineer',evidence_excerpt:'Required: electrical design and AutoCAD. Relevant degree. No age limit.'});
const requirements=[{quote:'electrical design',kind:'skill'},{quote:'AutoCAD',kind:'skill'},{quote:'Relevant degree',kind:'qualification'}];
test('extraction contains only public vacancy fields, not candidate details',()=>{
 const c=requirementContext({title:'Engineer',evidence_excerpt:'AutoCAD required',candidate_id:'private',full_name:'Private Name'});
 assert.deepEqual(c,{title:'Engineer',excerpt:'AutoCAD required'});assert.doesNotMatch(requirementPrompt(c).user,/private|Private Name/);
});
test('requirements are exact source quotes; invented, protected and duplicate items rejected',()=>{
 assert.deepEqual(validateRequirements({requirements},context),requirements);
 for(const r of [{quote:'SolidWorks',kind:'skill'},{quote:'age limit',kind:'experience'},{quote:'AutoCAD',kind:'inferred'}])assert.throws(()=>validateRequirements({requirements:[r]},context));
 assert.throws(()=>validateRequirements({requirements:[requirements[0],requirements[0]]},context));
 assert.deepEqual(validateRequirements({requirements:[]},context),[]);
});
test('mentions are explicitly unverified and missing text is not a negative decision',()=>{
 const r=evidenceReview({experience_summary:'No electrical design experience. Familiar with AutoCAD.',full_name:'Relevant degree',email:'private@example.com'},requirements);
 assert.equal(r[0].status,'text_mention_review_required');assert.match(r[0].mentions[0].excerpt,/No electrical design/);assert.equal(r[2].status,'not_found_in_selected_fields');assert.doesNotMatch(JSON.stringify(r),/private@example.com/);
});
test('coverage counts only human decisions and never emits candidate suitability or ranking',()=>{
 const r=evidenceReview({experience_summary:'AutoCAD'},requirements);
 assert.deepEqual(coverageSummary(r,{1:'evidenced',2:'not_evidenced'}),{evidenced:1,not_evidenced:1,unclear:1,total:3,coverage:33,decision:'human_review_required'});
 assert.equal(coverageSummary([],{}).coverage,null);
});
test('edge helper matches tested application implementation',()=>{
 assert.equal(readFileSync(new URL('../supabase/functions/_shared/intelligence-requirements.mjs',import.meta.url),'utf8'),readFileSync(new URL('../src/lib/candidateRequirementReview.mjs',import.meta.url),'utf8'));
});
