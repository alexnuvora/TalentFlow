import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {employerFaqs,employerGuidance,employerSchema} from '../src/lib/employerSeo.mjs';
import {crawlDetails,crawlFaqs} from '../scripts/seo-content.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('employer reference layout retains crawl content, original FAQs, links and schema',()=>{
 assert.deepEqual(employerGuidance,crawlDetails['/employers']);
 assert.deepEqual(employerFaqs.map(([q,a])=>({q,a})),crawlFaqs['/employers']);
 assert.equal(employerFaqs.length,6);
 for(const q of ['What kind of recruitment does Vorlen provide?','Does Vorlen send CVs without reviewing candidates?','Can we talk before formally engaging?'])assert.ok(employerFaqs.some(([question])=>q===question));
 const schema=employerSchema();assert.equal(schema[0].serviceType,'Permanent recruitment for employers');assert.equal(schema[0].provider['@id'],'https://www.vorlen.co.uk/#organization');assert.equal(schema[1].mainEntity.length,6);assert.equal(schema[2]['@type'],'BreadcrumbList');
 const page=read('src/pages/EmployersReference.tsx');for(const symbol of ['page.intro','page.audience','page.points.map','page.sections.map','employerGuidance.map','employerFaqs.map','related.map','/tools/recruitment-fee-calculator','/tools/recruitment-brief-template','/contact?reason=employer','<MarketingHeader/>','<MarketingFooter/>'])assert.ok(page.includes(symbol),symbol);
 assert.match(read('src/pages/SeoLanding.tsx'),/pathname==='\/employers'\?employerSchema\(\)/);
 assert.match(read('scripts/seo-build.mjs'),/jsonLd:employerSchema\(base\)/);
});

test('employer conversion form uses the existing public enquiry workflow and limits preview testing to a single origin and time window',()=>{const form=read('src/components/EmployerEnquiryForm.tsx');const page=read('src/pages/EmployersReference.tsx');assert.ok(page.includes('Permanent recruitment for UK employers'));assert.ok(page.includes('<EmployerEnquiryForm/>'));for(const symbol of ["'public-enquiry'","reason:'employer'","getPublicAttribution(","trackSiteEvent('employer_enquiry')","vorlen:employer-enquiry-success","data.reference","disabled={busy||previewBlocked}","previewTest","if(!preview)","/privacy"])assert.ok(form.includes(symbol),symbol);assert.match(read('src/pages/vorlen-employers-reference.css'),/vorlen-page-05\.webp/);});

test('live preview testing is temporary, exact-origin and labelled',()=>{const form=read('src/components/EmployerEnquiryForm.tsx'),edge=read('supabase/functions/public-enquiry/index.ts');for(const s of [form,edge]){assert.ok(s.includes('https://talentflow-git-feat-vorlen-reference-homepage-talent-flow3.vercel.app'));assert.ok(s.includes('2026-12-10T00:00:00Z'));}for(const marker of ["reason!=='employer'||sourcePage!=='/employers'","[TEST - preview]","[TEST]","if(!originAllowed)","if((count||0)>=3)"])assert.ok(edge.includes(marker),marker);});

test('public enquiry notifications default to the established verified Vorlen sender',()=>{const edge=read('supabase/functions/public-enquiry/index.ts');assert.ok(edge.includes("Deno.env.get('VORLEN_ENQUIRY_FROM')?.trim()||'Vorlen <hello@vorlen.co.uk>'"));assert.ok(edge.includes("to:['contact@vorlen.co.uk']"));assert.ok(edge.includes('reply_to:email'));});

test('employer form omits obsolete preview warning while retaining submission safeguards',()=>{const form=read('src/components/EmployerEnquiryForm.tsx');assert.ok(!form.includes('Preview only — no enquiries are sent from this test website.'));assert.ok(form.includes('disabled={busy||previewBlocked}'));assert.ok(form.includes('Live test mode'));});
