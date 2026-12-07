import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('contact redesign retains metadata, enquiry workflow, attribution and privacy link',()=>{const p=read('src/pages/Contact.tsx');for(const value of ["Contact Vorlen | UK Permanent Recruitment","Talk to Vorlen about a permanent vacancy, candidate query or recruitment partnership.","path:'/contact'","'public-enquiry'","getPublicAttribution(","trackSiteEvent('employer_enquiry')","vorlen:employer-enquiry-success","role_title:reason==='employer'","website","/privacy","<MarketingHeader/>","<MarketingFooter/>","value:'candidate'","value:'partner'","value:'employer'"])assert.ok(p.includes(value),value);assert.ok(read('scripts/seo-build.mjs').includes("route:'/contact'"));});
test('permanent recruitment process link targets the same page',()=>{const p=read('src/pages/PermanentRecruitmentReference.tsx');assert.ok(p.includes('to="/services/permanent-recruitment#recruitment-process"'));assert.ok(p.includes('id="recruitment-process"'));assert.ok(p.includes('scrollIntoView'));});
