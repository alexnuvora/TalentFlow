import test from 'node:test';
import assert from 'node:assert/strict';
import {routeStyles,withRouteStyles} from '../scripts/route-styles.mjs';
test('route styles follow the current manifest and deduplicate shared assets',()=>{
 const manifest={legacy:{css:['assets/legacy-new.css'],imports:['shared']},campaign:{css:['assets/campaign-new.css'],imports:['shared']},shared:{css:['assets/shared-new.css']}};
 assert.deepEqual(routeStyles(manifest,['legacy','campaign']),['assets/legacy-new.css','assets/shared-new.css','assets/campaign-new.css']);
 const html='<head><link rel="stylesheet" href="/assets/shared-new.css"></head><body>unchanged</body>';
 const result=withRouteStyles(html,manifest,['legacy','campaign']);
 assert.equal(result.split('href="/assets/shared-new.css"').length-1,1);
 assert.match(result,/href="\/assets\/legacy-new.css"/);
 assert.match(result,/href="\/assets\/campaign-new.css"/);
 assert.equal(result.split('</head>')[1],html.split('</head>')[1]);
 assert.throws(()=>routeStyles(manifest,['missing']),/Missing route manifest entry/);
 assert.throws(()=>routeStyles({bad:{css:['../wrong.css']}},['bad']),/Invalid compiled CSS path/);
});
