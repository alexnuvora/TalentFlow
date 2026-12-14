import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {employerFaqs,employerGuidance,employerSchema} from '../src/lib/employerSeo.mjs';
import {crawlDetails,crawlFaqs} from '../scripts/seo-content.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('employer reference layout retains crawl content, original FAQs, links and schema',()=>{
 assert.deepEqual(employerGuidance,crawlDetails['/employers']);
 assert.deepEqual(employerFaqs.map(([q,a])=>({q,a})),crawlFaqs['/employers']);
 assert.equal(employerFaqs.length,7);
 for(const q of ['What kind of recruitment does Vorlen provide?','Does Vorlen send CVs without reviewing candidates?','Can we talk before formally engaging?','Do we need to visit an office to instruct Vorlen?'])assert.ok(employerFaqs.some(([question])=>q===question));
 const schema=employerSchema();assert.equal(schema[0].serviceType,'Permanent recruitment for employers');assert.equal(schema[0].provider['@id'],'https://www.vorlen.co.uk/#organization');assert.equal(schema[1].mainEntity.length,employerFaqs.length);assert.equal(schema[2]['@type'],'BreadcrumbList');
 const page=read('src/pages/EmployersReference.tsx');for(const symbol of ['page.intro','page.audience','page.points.map','page.sections.map','employerGuidance.map','employerFaqs.map','related.map','/tools/recruitment-fee-calculator','/tools/recruitment-brief-template','/contact?reason=employer','<MarketingHeader/>','<MarketingFooter/>'])assert.ok(page.includes(symbol),symbol);
 assert.match(read('src/pages/SeoLanding.tsx'),/pathname==='\/employers'\?employerSchema\(\)/);
 assert.match(read('scripts/seo-build.mjs'),/jsonLd:employerSchema\(base\)/);
});

test('employer form retains enquiry workflow and preview isolation',()=>{const form=read('src/components/EmployerEnquiryForm.tsx'),page=read('src/pages/EmployersReference.tsx');assert.ok(page.includes('Permanent recruitment for UK employers'));assert.ok(page.includes('<EmployerEnquiryForm/>'));for(const symbol of ["'public-enquiry'","reason:'employer'","getPublicAttribution(","trackSiteEvent('employer_enquiry')","vorlen:employer-enquiry-success","data.reference","disabled={busy||previewBlocked}","enquirySubmissionAllowed(","enquiryFailureMessage(","/privacy"])assert.ok(form.includes(symbol),symbol);assert.match(read('src/pages/vorlen-employers-reference.css'),/vorlen-page-05\.webp/);});
test('preview submissions fail closed on both forms and the edge function',()=>{const form=read('src/components/EmployerEnquiryForm.tsx'),contact=read('src/pages/Contact.tsx'),edge=read('supabase/functions/public-enquiry/index.ts');for(const source of [form,contact]){assert.match(source,/enquirySubmissionAllowed\(/);assert.match(source,/disabled=\{busy\|\|previewBlocked\}/);assert.match(source,/enquiryPreviewNotice/);assert.match(source,/enquiryFailureMessage\(/);assert.doesNotMatch(source,/previewTest|2026-12-10|Live test mode/);}assert.match(edge,/new Set\(\['https:\/\/www\.vorlen\.co\.uk','https:\/\/vorlen\.co\.uk'\]\)/);assert.ok(edge.indexOf("if(!originAllowed)")<edge.indexOf("const db=createClient"));assert.doesNotMatch(edge,/previewOrigin|previewTest|\[TEST - preview\]/);assert.ok(edge.includes("if((count||0)>=3)"));});
test('public enquiry notifications retain configured Vorlen sender',()=>{const edge=read('supabase/functions/public-enquiry/index.ts');assert.ok(edge.includes("Deno.env.get('VORLEN_ENQUIRY_FROM')?.trim()||'Vorlen <hello@vorlen.co.uk>'"));assert.ok(edge.includes("to:['contact@vorlen.co.uk']"));assert.ok(edge.includes('reply_to:email'));});
