import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDiscovery,normaliseCompany,searchLink} from '../src/lib/hiringDiscovery.mjs';
import {classifyOpportunity} from '../src/lib/recruitmentIntelligence.mjs';
const item={company_name:'Example Ltd',title:'Engineer',location:'Manchester',source_url:'https://example.com/jobs/1',evidence_excerpt:'Engineer advertised'};
test('discovery rejects unsupported and duplicate evidence',()=>{
 const x=parseDiscovery(JSON.stringify([item,{...item,company_name:' example  ltd '},{...item,source_url:'javascript:alert(1)'},{...item,evidence_excerpt:''}]));
 assert.equal(x.results.length,1);assert.equal(x.issues.length,3);
 assert.throws(()=>parseDiscovery('{}'));assert.throws(()=>parseDiscovery('bad'));
 assert.throws(()=>parseDiscovery(JSON.stringify(Array(101).fill(item))));
});
test('company identity and search encoding',()=>{
 assert.equal(normaliseCompany(' EXAMPLE   Ltd '),'example ltd');
 assert.equal(new URL(searchLink('C++ engineer','Manchester')).searchParams.get('q'),'C++ engineer Manchester UK careers vacancies');
});
test('stale or unrelated evidence cannot generate a verified opportunity',()=>{
 const client={id:'a',company_name:'Example Ltd'};
 const now=Date.parse('2026-12-02T12:00Z');
 const v={...item,client_id:'a',status:'stale',last_verified_at:'2026-12-01T12:00Z',expires_at:'2026-12-03T12:00Z'};
 assert.equal(classifyOpportunity(client,[v],now).stage,'recheck');
 assert.equal(classifyOpportunity(client,[{...v,client_id:'b',status:'verified'}],now).stage,'research');
});
