import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('reference homepage uses published jobs and real public routes',()=>{const page=read('src/pages/Landing.tsx');assert.match(page,/getPublicJobs\(\)/);assert.match(page,/publicJobSlug\(j\)/);assert.match(page,/navigate\(searchUrl\(query,place,type\)\)/);assert.match(page,/application_mode!=='register_interest'/);assert.doesNotMatch(page,/10,000\+|98%|121 456 7890/);});
test('careers reads keyword, location and type from the homepage URL',()=>{const page=read('src/pages/CareersHome.tsx');for(const field of ['q','location','type'])assert.ok(page.includes("params.get('"+field+"')"));assert.match(page,/eq\('status','published'\)/);assert.match(page,/terms.every/);});
test('reference photographs are checked into the branch',()=>{for(const name of ['hero','hero-mobile','cta','engineering','healthcare','logistics','sales','office','industrial','team'])assert.ok(existsSync(new URL('../public/images/home-reference/'+name+'.webp',import.meta.url)),name);});
