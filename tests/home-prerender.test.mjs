import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('real homepage prerender uses the same React content and hydrates only the homepage',()=>{
 assert.match(read('src/entry-home-ssr.tsx'),/renderToString/);
 assert.match(read('src/entry-home-ssr.tsx'),/AppContent landing=\{Landing\}/);
 assert.match(read('src/main.tsx'),/root.dataset.homePrerender==='true'&&window.location.pathname==='\/'/);
 assert.match(read('src/main.tsx'),/hydrateRoot\(root,tree\(Landing\)\)/);
 assert.match(read('scripts/seo-build.mjs'),/await prerenderHome\(homeHtml\)/);
 assert.match(read('scripts/prerender-home.mjs'),/manifest\.json/);
});

test('homepage inlines its actual compiled CSS and fixture advertises authorization explicitly',()=>{
 const build=read('scripts/prerender-home.mjs'),fixture=read('tests/browser/performance-fixture.mjs');
 assert.match(build,/data-home-critical-css="true"/);assert.match(build,/new Set\(\[\.\.\.existing,\.\.\.styles\]\)/);
 assert.match(fixture,/Access-Control-Allow-Headers','authorization, apikey/);
});
