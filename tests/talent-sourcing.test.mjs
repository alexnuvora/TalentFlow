import test from 'node:test';
import assert from 'node:assert/strict';
import {sourcingState,sourcingPack,sourceReadiness} from '../src/lib/talentSourcing.mjs';
const job={id:'abcde123-0000-0000-0000-000000000000',title:'HGV Driver',location:'Widnes',status:'published',partner_sourcing_state:'published',application_mode:'apply',client_name:'Private employer'};
test('only approved public vacancies can generate public sourcing links',()=>{
 assert.equal(sourcingState(job),'public');
 assert.equal(sourcingState({...job,status:'draft',partner_sourcing_state:'internal_sourcing_approved'}),'internal');
 for(const patch of [{status:'paused'},{status:'closed'},{status:'draft'},{partner_sourcing_state:'research_opportunity'},{application_mode:'unknown'}])assert.equal(sourcingState({...job,...patch}),'blocked');
 assert.throws(()=>sourcingPack({...job,status:'draft',partner_sourcing_state:'internal_sourcing_approved'},'linkedin'));
 assert.throws(()=>sourcingPack(job,'unknown'));
});
test('sourcing copy directs candidates to secure canonical application pages and excludes client identity',()=>{
 const p=sourcingPack(job,'indeed');
 const url=new URL(p.url);
 assert.equal(url.origin,'https://vorlen.co.uk');
 assert.equal(url.pathname,'/careers/hgv-driver-widnes-abcde123');
 assert.equal(url.searchParams.get('utm_source'),'indeed');
 assert.doesNotMatch(p.message,/Private employer/);
 assert.match(p.message,/secure application page/);
 assert.equal(sourcingPack({...job,application_mode:'register_interest'},'referral').action,'Register your interest');
});
test('provider statuses are reported without claiming access',()=>{
 assert.deepEqual(sourceReadiness([{category:'candidate_source',provider:'cv_library',display_name:'CV-Library',status:'configuration_required'},{category:'other',provider:'example'}]),[{provider:'cv_library',name:'CV-Library',status:'configuration_required'}]);
});
