import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('mobile hero sizes are preloaded with matching responsive sources',()=>{
 const home=read('src/pages/Landing.tsx'),seo=read('scripts/seo-build.mjs');
 for(const width of [640,960,1280]){
  const file='public/images/home-optimized/hero-'+width+'.webp';
  const asset=readFileSync(new URL('../'+file,import.meta.url));
  assert.equal(asset.toString('ascii',0,4),'RIFF');
  assert.equal(asset.toString('ascii',8,12),'WEBP');
  assert.ok(statSync(new URL('../'+file,import.meta.url)).size<82722);
  assert.ok(home.includes('hero-'+width+'.webp '+width+'w'));assert.ok(seo.includes('hero-'+width+'.webp '+width+'w'));
 }
 assert.match(home,/sizes="480px"/);assert.match(seo,/imagesizes="480px"/);
});
test('homepage uses only public fields and anonymous request; auth remains in guarded chunk',()=>{
 const app=read('src/App.tsx'),home=read('src/pages/Landing.tsx'),jobs=read('src/lib/homepageJobs.ts');
 assert.doesNotMatch(app,/from ['"].*supabase/);assert.doesNotMatch(home,/from ['"].*\/api['"]/);
 assert.match(jobs,/status:'eq.published'/);assert.match(jobs,/credentials:'omit'/);
 assert.doesNotMatch(jobs,/hirer_name|application_questions|description|service_role/);
 assert.match(read('src/components/WorkspaceGates.tsx'),/supabase.auth.getSession/);
});
test('analytics still requires consent and has bounded client and server requests',()=>{
 const c=read('src/lib/siteAnalytics.ts'),s=read('api/site-analytics.mjs');
 assert.match(c,/analyticsAllowed/);assert.match(c,/keepalive:event!=='page_view'/);assert.match(c,/AbortSignal.timeout\(8000\)/);assert.match(c,/response.text\(\)/);
 assert.match(s,/AbortSignal.timeout\(7000\)/);assert.match(s,/signal:deadline/);
});
