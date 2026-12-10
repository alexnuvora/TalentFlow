import test from 'node:test';
import assert from 'node:assert/strict';
import {businessDomain,companyProfile,publishedMailboxes} from '../src/lib/businessEnrichment.mjs';
const now=Date.parse('2026-12-02T12:00Z');
const source={uri:'https://www.example.co.uk/careers',still_on_page:true,last_seen_on:'2026-11-30'};
const row={value:'jobs@example.co.uk',type:'generic',provenance:'found',confidence:95,sources:[source]};
test('business domain rejects invalid URLs and known consumer domains',()=>{
 assert.equal(businessDomain('https://www.example.co.uk'),'example.co.uk');
 for(const v of ['gmail.com','localhost','127.0.0.1','https://user:pass@example.co.uk','javascript:alert(1)'])assert.equal(businessDomain(v),'');
});
test('company lookup requires exact number and compares legal name without assuming domain ownership',()=>{
 const data={company_number:'12345678',company_name:'EXAMPLE LIMITED',company_status:'active'};
 assert.equal(companyProfile(data,'Example Ltd','12345678').nameMatches,true);
 assert.equal(companyProfile(data,'Other Ltd','12345678').nameMatches,false);
 assert.equal(companyProfile(data,'Example Ltd','87654321'),null);
});
test('mailbox results reject inferred, named, stale, off-domain and unobserved results',()=>{
 const invalid=[{...row,type:'personal'},{...row,provenance:'inferred'},{...row,value:'jobs@other.co.uk'},{...row,sources:[{...source,uri:'https://example.co.uk.evil.test/jobs'}]},{...row,sources:[{...source,still_on_page:false}]},{...row,sources:[{...source,last_seen_on:'2025-01-01'}]}];
 assert.equal(publishedMailboxes({data:{emails:invalid}},'example.co.uk',now).length,0);
 const result=publishedMailboxes({data:{emails:[row,row,...invalid]}},'example.co.uk',now);
 assert.equal(result.length,1);assert.equal(result[0].status,'review_required');assert.equal(result[0].authority,'unknown');assert.equal(result[0].providerConfidence,95);
});
