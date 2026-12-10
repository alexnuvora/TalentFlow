import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('real homepage prerender uses the same React content and hydrates only the homepage',()=>{
 assert.match(read('src/entry-home-ssr.tsx'),/renderToString/);
 assert.match(read('src/entry-home-ssr.tsx'),/AppContent landing=\{Home\}/);
 assert.match(read('src/main.tsx'),/root.dataset.homePrerender==='true'&&window.location.pathname==='\/'/);
 assert.match(read('src/main.tsx'),/hydrateRoot\(root,tree\(Home\)\)/);
 assert.match(read('scripts/seo-build.mjs'),/await prerenderHome\(homeHtml,homeJobs\)/);
 assert.match(read('scripts/prerender-home.mjs'),/manifest\.json/);
 assert.match(read('scripts/prerender-home.mjs'),/home-public-jobs/);
 assert.match(read('src/main.tsx'),/home-public-jobs/);
 assert.match(read('src/entry-home-ssr.tsx'),/initialJobs=\{initialJobs\}/);
});

test('homepage inlines its actual compiled CSS and fixture advertises authorization explicitly',()=>{
 const build=read('scripts/prerender-home.mjs'),fixture=read('tests/browser/performance-fixture.mjs');
 assert.match(build,/data-home-critical-css="true"/);assert.match(build,/new Set\(\[\.\.\.existing,\.\.\.styles\]\)/);
 assert.match(fixture,/Access-Control-Allow-Headers','authorization, apikey/);
});

test('embedded mobile hero uses the original optimized WebP and avoids duplicate mobile preload',()=>{
 const build=read('scripts/prerender-home.mjs'),main=read('src/main.tsx');
 assert.match(build,/hero-960\.webp/);assert.match(build,/data:image\/webp;base64,/);assert.match(build,/mobileImage\.length>24000/);assert.match(main,/source\[data-inline-mobile-hero\]/);assert.match(build,/Unexpected homepage entry script count/);
});
