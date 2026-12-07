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
