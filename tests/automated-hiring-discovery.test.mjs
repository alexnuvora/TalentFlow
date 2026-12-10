import test from 'node:test';
import assert from 'node:assert/strict';
import {validateSources,feedUrl,extractFeed,collectHiringFeeds,boundedJson,MAX_BYTES} from '../src/lib/automatedHiringDiscovery.mjs';
const config={provider:'greenhouse',board_token:'example',company_name:'Example Employer Ltd',approved:true,permission_reference:'QA fixture only',locations:['Manchester']};
const source=validateSources(JSON.stringify([config]))[0];
const job=(id=1,loc='Manchester, UK')=>({id,title:'Engineer',location:{name:loc},absolute_url:'https://job-boards.greenhouse.io/example/jobs/'+id+'?utm_source=test'});
const lever={...config,provider:'lever_eu',board_token:'other',company_name:'Other Employer Ltd'};
test('explicit source permissions and fixed hosts are mandatory',()=>{
 for(const bad of [{...config,approved:false},{...config,permission_reference:''},{...config,provider:'constructor'},{...config,board_token:'../secret'},{...config,board_token:'https://evil.example'}])assert.throws(()=>validateSources(JSON.stringify([bad])));
 assert.throws(()=>validateSources(JSON.stringify([config,config])));
 assert.equal(feedUrl(source),'https://boards-api.greenhouse.io/v1/boards/example/jobs');
 assert.equal(feedUrl(validateSources(JSON.stringify([lever]))[0]),'https://api.eu.lever.co/v0/postings/other?mode=json');
});
test('Greenhouse retains only canonical matching jobs, location and exact source evidence',()=>{
 const a=extractFeed(source,{jobs:[job(),job(),job(2,'London'),{...job(3),absolute_url:'https://evil.example/example/jobs/3'},{...job(4),absolute_url:'https://job-boards.greenhouse.io/another/jobs/4'}]});
 assert.equal(a.records.length,1);assert.equal(a.records[0].source_url,'https://job-boards.greenhouse.io/example/jobs/1');assert.equal(a.records[0].company_name,'Example Employer Ltd');assert.equal(a.issues.duplicate,1);assert.equal(a.issues.filtered,1);assert.equal(a.issues.invalid,2);
});
test('Lever EU feed uses its regional board and rejects mismatched posting identity',()=>{
 const s=validateSources(JSON.stringify([lever]))[0],row={id:'abc-123',text:'Driver',categories:{location:'Manchester'},hostedUrl:'https://jobs.eu.lever.co/other/abc-123'};
 const r=extractFeed(s,[row,{...row,id:'different'},{...row,id:'third',hostedUrl:'https://jobs.lever.co/other/third'}]);
 assert.equal(r.records.length,1);assert.equal(r.issues.invalid,2);
});
test('partial source failure is explicit and cannot create verified records',async()=>{
 const result=await collectHiringFeeds(validateSources(JSON.stringify([config,lever])),{fetcher:async(url,options)=>{assert.equal(options.redirect,'error');assert.equal(options.method,'GET');if(url.includes('lever'))return new Response('busy',{status:429});return Response.json({jobs:[job()]})}});
 assert.equal(result.manifest.complete,false);assert.equal(result.manifest.verified,false);assert.equal(result.manifest.crm_writes,false);assert.equal(result.manifest.sources[1].state,'failed');assert.equal(result.batches[0].length,1);
});
test('exports bounded batches compatible with existing vacancy review workflow',async()=>{
 const result=await collectHiringFeeds([source],{fetcher:async()=>Response.json({jobs:Array.from({length:201},(_,i)=>job(i+1))})});
 assert.equal(result.manifest.complete,true);assert.deepEqual(result.batches.map(b=>b.length),[100,100,1]);assert.equal(result.manifest.records,201);
});
test('invalid or oversized feed fails closed without implying that jobs disappeared',async()=>{
 assert.throws(()=>extractFeed(source,{error:'unavailable'}));assert.throws(()=>extractFeed(source,{jobs:Array.from({length:1001},(_,i)=>job(i+1))}));
 await assert.rejects(boundedJson(new Response('html',{headers:{'content-type':'text/html'}})));
 await assert.rejects(boundedJson(new Response('x'.repeat(MAX_BYTES+1),{headers:{'content-type':'application/json'}})));
 const r=await collectHiringFeeds([source],{fetcher:async()=>Response.json({jobs:[{id:2}]})});
 assert.equal(r.manifest.complete,false);assert.equal(r.manifest.records,0);
});
test('empty valid feed is distinguishable from failed source',async()=>{
 const r=await collectHiringFeeds([source],{fetcher:async()=>Response.json({jobs:[]})});
 assert.equal(r.manifest.complete,true);assert.equal(r.manifest.sources[0].state,'success');assert.equal(r.manifest.batches,0);
});
