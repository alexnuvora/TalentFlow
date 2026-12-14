import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {growthPages,growthSchema} from '../src/lib/growthSeo.mjs';
import {homeResourceLinks} from '../src/lib/homeSeo.mjs';
import {analyticsPath} from '../src/lib/siteConsent.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('employer growth pages have unique metadata, crawlable entry points and real enquiry destinations',()=>{
 const titles=new Set();
 for(const [route,page] of Object.entries(growthPages)){
  assert.ok(!titles.has(page.metaTitle));titles.add(page.metaTitle);
  assert.ok(page.metaDescription.length<=155,route+' description too long');
  assert.ok(page.sections.length>=3&&page.faq.length>=4);
  assert.equal(page.ctaTo,'/contact?reason=employer');
  assert.ok(homeResourceLinks.some(([link])=>link===route));
  assert.ok(read('src/App.tsx').includes('path="'+route+'"'));
  assert.equal(analyticsPath(route),route);
  assert.ok(read('supabase/migrations/20261214161627_growth_page_analytics.sql').includes("'"+route+"'"));
  assert.deepEqual(growthSchema(route)[1].mainEntity.map(q=>[q.name,q.acceptedAnswer.text]),page.faq);
  assert.ok(growthSchema(route).some(s=>s['@type']==='BreadcrumbList'));
 }
 assert.equal(titles.size,4);
});
