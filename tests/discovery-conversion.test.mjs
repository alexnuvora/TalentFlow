import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {homeSchema,homeFaqs} from '../src/lib/homeSeo.mjs';
import {employerFaqs} from '../src/lib/employerSeo.mjs';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
test('fee example and online service availability agree across employer and home answers',()=>{
 for(const faqs of [homeFaqs,employerFaqs]){
  assert.ok(faqs.some(([,a])=>a.includes('£40,000')&&a.includes('£6,000')&&a.includes('15%')));
  assert.ok(faqs.some(([,a])=>/email/i.test(a) && !/by phone/i.test(a)&&/online/i.test(a)));
 }
 const organization=homeSchema()[0];
 assert.equal(organization['@id'],'https://www.vorlen.co.uk/#organization');
 assert.equal(organization.identifier.value,'17387520');
});
test('runtime SEO prevents schema from another page and clears missing jobs',async()=>{
 const seo=await read('src/lib/seo.ts');
 assert.ok(seo.includes("initialCanonical!==canonical"));
 assert.ok(seo.includes("jsonLd&&!robots.includes('noindex')"));
 const careers=await read('src/pages/Careers.tsx');
 assert.ok(careers.includes('if(!data&&!error){setSeo'));
 assert.ok(careers.includes("robots:'noindex,follow'"));
});
test('machine-readable reference agrees with public service facts',async()=>{
 for(const path of ['public/llms.txt','scripts/seo-build.mjs']){
  const content=await read(path);
  for(const phrase of ['15%','£40,000','£6,000','not a walk-in recruitment location'])assert.ok(content.includes(phrase),path+' missing '+phrase);
 }
});
