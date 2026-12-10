import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('campaign edge uses identical shared validation helpers and no frontend service key',()=>{
 for(const name of ["intelligenceAuth","campaignExecution","campaignPlan","recruitmentIntelligence","outreachDraft","followupState","mailboxMonitor","delivery-status","delivery-events"])assert.equal(read('supabase/functions/recruitment-campaigns/lib/'+name+'.mjs'),read('src/lib/'+name+'.mjs'));
 for(const name of ["campaign-plan","campaign-execution","campaign-tracking"]){assert.match(read('server/'+name+'.mjs'),/campaignProxy/);assert.doesNotMatch(read('server/'+name+'.mjs'),/SERVICE_ROLE_KEY/);assert.match(read('supabase/functions/recruitment-campaigns/'+name+'.mjs'),/requireManager/)}
 assert.doesNotMatch(read('server/campaign-proxy.mjs'),/SERVICE_ROLE_KEY/);
 assert.match(read('supabase/functions/recruitment-campaigns/campaign-execution.mjs'),/VORLEN_CAMPAIGN_DISPATCH_ENABLED!=='true'/);
 assert.match(read('supabase/functions/recruitment-campaigns/campaign-execution.mjs'),/internal_test.*dispatch_enabled:false/);
});

test('delivery webhook shares the same terminal evidence and status logic',()=>{
 for(const name of ['delivery-events','delivery-status'])assert.equal(read('supabase/functions/recruitment-delivery-webhook/lib/'+name+'.mjs'),read('src/lib/'+name+'.mjs'));
});
