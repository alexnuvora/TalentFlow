import test from 'node:test';
import assert from 'node:assert/strict';
import {buildResearchQuery,normaliseSearchResults} from '../src/lib/researchSearch.mjs';
test('search queries are bounded and use company rather than personal identity',()=>{
 assert.equal(buildResearchQuery({kind:'hiring',role:'HGV driver',location:'Manchester'}),'HGV driver Manchester UK careers vacancies');
 assert.match(buildResearchQuery({kind:'contacts',company:'Example Ltd'}),/^"Example Ltd" recruitment/);
 assert.throws(()=>buildResearchQuery({kind:'hiring',role:'',location:'Manchester'}));
 assert.throws(()=>buildResearchQuery({kind:'unknown'}));
 assert.ok(buildResearchQuery({kind:'hiring',role:'x'.repeat(1000),location:'Manchester'}).length<150);
});
test('provider results are bounded, deduplicated and never marked verified',()=>{
 const item={title:'Careers',url:'https://example.com/jobs',description:'Public careers page'};
 const output=normaliseSearchResults({web:{results:[item,item,{...item,url:'javascript:alert(1)'},{...item,title:''}]}});
 assert.deepEqual(output,[item]);
 assert.equal(output[0].verified,undefined);
 assert.equal(normaliseSearchResults({}).length,0);
 assert.equal(normaliseSearchResults({web:{results:Array.from({length:40},(_,i)=>({...item,url:'https://example.com/'+i}))}}).length,20);
});
