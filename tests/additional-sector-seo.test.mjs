import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {additionalSectors,additionalSectorSchema} from '../src/lib/additionalSectorSeo.mjs';
import {homeResourceLinks} from '../src/lib/homeSeo.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('office support and industrial specialisms are permanent recruitment landing pages',()=>{
 const routes=['/sectors/office-support','/sectors/industrial'];
 const landing=read('src/pages/Landing.tsx'),header=read('src/components/MarketingHeader.tsx'),app=read('src/App.tsx');
 for(const route of routes){
  const page=additionalSectors[route];
  assert.ok(page);
  assert.ok(page.metaDescription.length<=155);
  assert.equal(page.ctaTo,'/contact?reason=employer');
  assert.ok(page.related.some(([href])=>href.startsWith('/careers?q=')));
  assert.ok(homeResourceLinks.some(([href])=>href===route));
  assert.ok(landing.includes("to:'"+route+"'"));
  assert.ok(header.includes("'"+route+"'"));
  assert.ok(app.includes('path="'+route+'"'));
  assert.ok(readFileSync(new URL('../public'+page.image,import.meta.url)).length>0);
  const schema=additionalSectorSchema(route);
  assert.equal(schema[0].url,'https://www.vorlen.co.uk'+route);
  assert.equal(schema[0].description,page.intro);
  assert.deepEqual(schema[1].mainEntity.map(q=>[q.name,q.acceptedAnswer.text]),page.faq);
  assert.equal(schema[2].itemListElement[1].item,'https://www.vorlen.co.uk'+route);
 }
 assert.notEqual(additionalSectors[routes[0]].metaTitle,additionalSectors[routes[1]].metaTitle);
 assert.notEqual(additionalSectors[routes[0]].metaDescription,additionalSectors[routes[1]].metaDescription);
});
