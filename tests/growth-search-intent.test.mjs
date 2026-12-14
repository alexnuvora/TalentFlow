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
 assert.equal(titles.size,5);
});

test('employer keyword intent is represented in relevant public content',()=>{
 const jobBoards=JSON.stringify(growthPages['/guides/indeed-linkedin-recruitment-alternatives']).toLowerCase();
 for(const phrase of ['advertise jobs','post a vacancy','free job posting','job advertising','recruitment websites','hiring platforms','job board alternatives'])assert.ok(jobBoards.includes(phrase),phrase);
 const source=read('src/pages/SeoLanding.tsx');
 const sourcing=source.slice(source.indexOf("'/services/candidate-sourcing':{"),source.indexOf("'/services/recruitment-for-smes':{")).toLowerCase();
 const sme=source.slice(source.indexOf("'/services/recruitment-for-smes':{"),source.indexOf("'/sectors/technology':{")).toLowerCase();
 for(const phrase of ['find cvs','cv database','candidate search'])assert.ok(sourcing.includes(phrase),phrase);
 for(const phrase of ['recruitment outsourcing','recruitment software'])assert.ok(sme.includes(phrase),phrase);
});
