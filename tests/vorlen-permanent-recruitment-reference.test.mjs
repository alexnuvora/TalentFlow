import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {permanentFaqs,permanentGuidance,permanentSchema,permanentTitle} from '../src/lib/permanentRecruitmentSeo.mjs';
import {crawlDetails,crawlFaqs} from '../scripts/seo-content.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('permanent recruitment keeps original crawl guidance and synchronizes FAQ and service schema',()=>{
 assert.deepEqual(permanentGuidance,crawlDetails['/services/permanent-recruitment']);
 assert.deepEqual(crawlFaqs['/services/permanent-recruitment'],permanentFaqs.map(([q,a])=>({q,a})));
 assert.equal(permanentFaqs.length,5);
 for(const question of ['What is permanent recruitment?','What stages does Vorlen cover?','Does Vorlen work across the UK?'])assert.ok(permanentFaqs.some(([q])=>q===question));
 const [service,faq,crumbs]=permanentSchema();
 assert.equal(service.url,'https://www.vorlen.co.uk/services/permanent-recruitment');
 assert.equal(service.provider['@id'],'https://www.vorlen.co.uk/#organization');
 assert.equal(service.areaServed.name,'United Kingdom');
 assert.equal(faq.mainEntity.length,5);
 assert.equal(crumbs['@type'],'BreadcrumbList');
 assert.equal(permanentTitle,'Permanent Recruitment Agency UK | Vorlen');
 const page=read('src/pages/PermanentRecruitmentReference.tsx');
 for(const marker of ['page.intro','page.audience','page.points.map','page.sections.map','permanentGuidance.map','permanentFaqs.map','related.map','/tools/recruitment-fee-calculator','/tools/recruitment-brief-template','<MarketingHeader/>','<MarketingFooter/>','page.ctaTo'])assert.ok(page.includes(marker),marker);
 assert.match(read('src/pages/SeoLanding.tsx'),/pathname==='\/services\/permanent-recruitment'\?permanentSchema\(\)/);
 assert.match(read('scripts/seo-build.mjs'),/jsonLd:permanentSchema\(base\)/);
});

test('permanent recruitment reuses approved brand components and distinct illustrative imagery',()=>{const page=read('src/pages/PermanentRecruitmentReference.tsx');for(const marker of ['className="ve-hero vr-hero" data-nav-theme="dark"','<span>from brief to placement.</span>','className="ve-button ve-button-primary"','className="ve-button ve-button-outline"','[Layers,Laptop,PoundSterling,CalendarDays]','/images/vorlen-page-07.webp','className="ve-cta vr-final" data-nav-theme="dark"'])assert.ok(page.includes(marker),marker);assert.ok(read('src/components/MarketingHeader.tsx').includes("location.pathname==='/services/permanent-recruitment'"));assert.ok(!page.includes('<em>'));});
