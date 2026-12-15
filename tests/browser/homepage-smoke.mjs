import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {publicJobSlug} from '../../src/lib/publicJobSlug.mjs';
import {growthPages,growthSchema} from '../../src/lib/growthSeo.mjs';
import {homeResourceLinks} from '../../src/lib/homeSeo.mjs';
const base='http://127.0.0.1:4173';
const fixture=[{id:'bfaa55f4-e1c0-4f5a-a603-6837a94f66cb',slug:'electrical-engineer-manchester',title:'Electrical Engineer',location:'Manchester',employment_type:'permanent',description:'Electrical engineering and design',salary_min:40000,salary_max:50000,pay_interval:'year',application_mode:'apply',commission_text:null,pay_text:null,minimum_remuneration_text:null},{id:'00fa55f4-e1c0-4f5a-a603-6837a94f66cc',slug:'sales-specialist-leeds',title:'Sales Specialist',location:'Leeds',employment_type:'permanent',description:'B2B sales',application_mode:'apply'}];
await mkdir('homepage-qa',{recursive:true});
const browser=await chromium.launch({headless:true});
async function assertNoOverflow(page,label){
 const sizes=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,content:document.documentElement.scrollWidth}));
 assert.ok(sizes.content<=sizes.viewport+2,label+' horizontal overflow '+JSON.stringify(sizes));
}
async function assertApplicationSpacing(page,width,step){
 await page.locator('.job-application-form .form-step').waitFor({state:'visible'});
 const layout=await page.locator('.job-application-form').evaluate(form=>{
  const card=form.closest('.job-apply-card').getBoundingClientRect(),intro=form.querySelector('.job-apply-intro h2').getBoundingClientRect(),progress=form.querySelector('.application-progress-v2').getBoundingClientRect(),fieldset=form.querySelector('.form-step'),heading=fieldset.querySelector('.job-step-heading').getBoundingClientRect();
  const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height}};
  return {card:{left:card.left,right:card.right},introLeft:intro.left,headingLeft:heading.left,headingGap:heading.top-progress.bottom,connected:fieldset.isConnected,padding:parseFloat(getComputedStyle(fieldset).paddingLeft),fields:[...fieldset.querySelectorAll('input:not([type=checkbox]),textarea,select,.review-box')].map(rect),actions:[...form.querySelectorAll('.job-form-actions .btn')].map(rect),alerts:[...form.querySelectorAll(':scope > .alert')].map(rect),checkboxes:[...fieldset.querySelectorAll('input[type=checkbox]')].map(rect)};
 });
 const inset=width<=560?20:24;
 assert.ok(layout.connected,'Step '+step+' fieldset must be attached at '+width);
 assert.equal(layout.padding,inset,'Step '+step+' inner padding '+width);
 assert.ok(Math.abs(layout.headingLeft-layout.introLeft)<=1,'Step heading aligns with card intro '+width);
 assert.ok(layout.headingGap>=16,'Step heading spaced from progress '+width);
 for(const field of [...layout.fields,...layout.actions,...layout.alerts]){
  assert.ok(field.left>=layout.card.left+inset-1&&field.right<=layout.card.right-inset+1,'Control stays in padded card '+JSON.stringify(field));
 }
 if(width<=560)for(const button of layout.actions)assert.ok(Math.abs(button.width-(layout.card.right-layout.card.left-2*inset-2))<=2,'Mobile action full width');
 for(const box of layout.checkboxes)assert.ok(box.height<=22&&box.width<=22,'Checkbox stays compact');
 await assertNoOverflow(page,'application step '+step+' '+width);
}
async function setup(width,height){
 const context=await browser.newContext({viewport:{width,height},isMobile:width<=430,hasTouch:width<=430||width===980,deviceScaleFactor:1});
 const page=await context.newPage(),errors=[],homepageRequests=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://vorlen-test.invalid/**',async route=>{
  const url=new URL(route.request().url());
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET, OPTIONS','access-control-allow-headers':'*','content-type':'application/json'};
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(url.pathname==='/rest/v1/jobs')homepageRequests.push({query:url.searchParams,headers:route.request().headers(),method:route.request().method()});
  return route.fulfill({status:200,headers,json:url.pathname.includes('/rest/v1/jobs')?fixture:[]});
 });
 await page.route('https://www.bestratedcompany.co.uk/badge/**',route=>route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="64"><rect width="200" height="64" fill="white"/></svg>'}));
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.locator('.vh-hero h1').waitFor();
 const reject=page.getByRole('button',{name:'Reject optional',exact:true});
 if(await reject.count())await reject.click();
 await page.getByRole('heading',{name:'Electrical Engineer',exact:true}).waitFor();
 assert.ok(homepageRequests.length>0,'homepage loaded published vacancy summaries');
 for(const request of homepageRequests){
  assert.equal(request.method,'GET');
  assert.equal(request.query.get('status'),'eq.published');
  assert.equal(request.query.get('order'),'created_at.desc');
  assert.equal(request.query.get('select'),'id,title,location,employment_type,application_mode,salary_min,salary_max,minimum_remuneration_text,pay_text:commission_text,pay_interval');
  assert.equal(request.headers.authorization,'Bearer local-browser-fixture-not-a-real-key');
  assert.equal(request.headers['x-vorlen-public'],'careers');
 }
 return {context,page,errors};
}
try{
 // Desktop mode on a phone should keep desktop navigation.
 {
  const {context,page}=await setup(980,1700);
  try{
   await assertNoOverflow(page,'wide touch portrait');
   assert.ok(await page.locator('.vh-nav').isVisible());
   await page.getByRole('link',{name:'Find candidates',exact:true}).click();
   assert.ok(await page.locator('#review input[name="role"]').evaluate(el=>el===document.activeElement));
   await page.waitForFunction(()=>document.querySelector('#review').getBoundingClientRect().top>=72 && document.querySelector('#review').getBoundingClientRect().top<140);
  }finally{await context.close()}
 }
 for(const [width,height] of [[320,740],[390,844],[768,1024],[1024,768],[1440,900]]){
  const {context,page,errors}=await setup(width,height);
  try{
   await assertNoOverflow(page,'home '+width);
   const assessment=page.locator('.hiring-example');
   assert.equal(await assessment.getByRole('heading',{name:'What a candidate introduction looks like',exact:true}).count(),1);
   assert.equal(await assessment.getByText('Illustrative example',{exact:true}).count(),1);
   assert.equal(await assessment.getByRole('link',{name:'How we assess candidates'}).getAttribute('href'),'/our-approach');
   const exampleLayout=await assessment.evaluate(el=>{
    const grid=el.querySelector('.hiring-example-grid'),root=el.closest('.vorlen-home');
    const font=node=>getComputedStyle(node).fontFamily;
    return {columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,rootFont:font(root),headingFont:font(el.querySelector('h2')),bodyFont:font(el.querySelector('.hiring-example-detail p')),panel:el.querySelector('.hiring-example-panel').getBoundingClientRect().width,gridWidth:grid.getBoundingClientRect().width};
   });
   assert.equal(exampleLayout.columns,width<=850?1:3,'assessment responsive columns '+width);
   assert.equal(exampleLayout.headingFont,exampleLayout.rootFont,'assessment heading typography');
   assert.equal(exampleLayout.bodyFont,exampleLayout.rootFont,'assessment body typography');
   assert.ok(exampleLayout.gridWidth<exampleLayout.panel,'assessment panel has inner spacing');

   const bounds=await page.locator('.hiring-hero').evaluate(hero=>{
    const rect=selector=>hero.querySelector(selector).getBoundingClientRect();
    return {copy:rect('.vh-hero-copy').bottom,review:rect('#review').top,image:rect('img.vh-hero-photo').bottom};
   });
   assert.ok(bounds.copy<=bounds.review,'Review must clear the headline and actions');
   assert.ok(bounds.image-bounds.review<50,'Review must leave the photo visible');
   assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>/\/src\/lib\/supabase\.ts|\/assets\/supabase-[^/]+\.js|\/src\/components\/LegacyRouteStyles\.tsx/.test(e.name))),false,'signed-out homepage must not load workspace SDK or legacy styles');
   const columns=await page.locator('.vh-sectors').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
   assert.equal(columns,width<=480?2:width<=850?3:6,'sector grid '+width);
   if(width>1000)assert.equal(await page.locator('.vh-process-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),4);
   assert.equal(await page.locator('footer .vh-resource-group a').count(),homeResourceLinks.length);
   assert.equal(await page.locator('main .vh-recruitment-resources').count(),0);
   assert.equal(await page.locator('h1').count(),1);
   assert.equal(await page.locator('.vh-header-shell .vorlen-wordmark').textContent(),'VORLEN');
   await page.waitForFunction(()=>document.querySelector('.vh-header-shell')?.getAttribute('data-nav-tone')==='dark');
   const heroHeader=await page.locator('.vh-header-shell .vh-header').evaluate(el=>{const s=getComputedStyle(el);return {background:s.backgroundImage,filter:s.backdropFilter}});assert.match(heroHeader.background,/linear-gradient/);assert.equal(heroHeader.filter,'none');
   await page.waitForFunction(()=>document.querySelector('.vh-header-shell')?.getAttribute('data-nav-blended')==='true');
   const scrollUnderHeader=async selector=>{await page.locator(selector).first().evaluate(el=>{const y=window.scrollY+el.getBoundingClientRect().top+Math.min(12,el.getBoundingClientRect().height/4);window.scrollTo({top:y,behavior:'instant'})})};
   if(width<=850){await scrollUnderHeader('.vl-review');await page.waitForFunction(()=>document.querySelector('.vh-header-shell')?.getAttribute('data-nav-tone')==='dark'&&document.querySelector('.vh-header-shell')?.getAttribute('data-nav-blended')==='false');assert.equal(await page.locator('.vh-header-shell .vh-header').evaluate(el=>getComputedStyle(el).backgroundImage),'none');}
   await scrollUnderHeader('.vh-specialisms');
   await page.waitForFunction(()=>document.querySelector('.vh-header-shell')?.getAttribute('data-nav-tone')==='light');
   await scrollUnderHeader('.vh-sector');
   await page.waitForFunction(()=>document.querySelector('.vh-header-shell')?.getAttribute('data-nav-tone')==='light');
   await scrollUnderHeader('.vh-footer');
   await page.waitForFunction(()=>document.querySelector('.vh-header-shell')?.getAttribute('data-nav-tone')==='dark'&&document.querySelector('.vh-header-shell')?.getAttribute('data-nav-blended')==='false');
   assert.equal(await page.locator('.vh-header-shell .vh-header').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
   assert.ok(Math.abs(await page.locator('.vh-header-shell .vh-header').evaluate(el=>el.getBoundingClientRect().top))<=1);
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   assert.equal(await page.locator('a.vh-job-card').count(),2);
   for(const link of await page.locator('a.vh-job-card').all()){assert.equal(await link.getAttribute('aria-label'),null);assert.ok((await link.innerText()).trim().length>0)}
   for(const link of await page.locator('.vh-footer-links a').all()){const rect=await link.boundingBox();assert.ok(rect&&rect.height>=24&&rect.width>=24,'footer link target must be at least 24px')}
   assert.equal(await page.locator('img.vh-hero-photo').getAttribute('fetchpriority'),'high');
   await page.locator('img.vh-hero-photo').evaluate(img=>img.decode());
   assert.ok(await page.locator('img.vh-hero-photo').evaluate((img,mobile)=>img.currentSrc.includes('/home-optimized/hero-')||(!mobile&&img.currentSrc.endsWith('/vorlen-hero-colleague.webp')),width<=850));
   for(const img of await page.locator('img[src*="home-optimized"]').all()){await img.scrollIntoViewIfNeeded();await img.evaluate((el)=>el.decode());assert.ok(await img.evaluate(el=>el.naturalWidth>0&&el.currentSrc.includes('home-optimized')),'responsive image loaded')}
   if(width<=600){const group=page.locator('.vh-resource-group').first();const trigger=group.getByRole('button');assert.equal(await trigger.getAttribute('aria-expanded'),'false');await trigger.click();assert.equal(await trigger.getAttribute('aria-expanded'),'true');await trigger.click();}
   const faq=page.locator('.vh-home-faq details').first();
   await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),'');
   if(width<=850){const toggle=page.locator('.vh-menu-toggle');assert.equal(await toggle.getAttribute('aria-label'),'Open menu');await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'true');assert.equal(await toggle.getAttribute('aria-label'),'Close menu');await page.waitForFunction(()=>{const el=document.querySelector('.vh-menu-line-middle');return el&&getComputedStyle(el).opacity==='0'});assert.notEqual(await toggle.locator('.vh-menu-line-top').evaluate(el=>getComputedStyle(el).transform),'none');assert.notEqual(await toggle.locator('.vh-menu-line-bottom').evaluate(el=>getComputedStyle(el).transform),'none');await page.keyboard.press('Escape');assert.equal(await toggle.getAttribute('aria-expanded'),'false');await page.waitForFunction(()=>{const el=document.querySelector('.vh-menu-line-middle');return el&&getComputedStyle(el).opacity==='1'});await page.waitForFunction(()=>getComputedStyle(document.querySelector('.vh-menu-line-top')).transform==='none');}
   assert.equal(await page.locator('.vh-hero .vl-review input:required').count(),4);
   await page.screenshot({path:'homepage-qa/home-'+width+'.png',fullPage:true,animations:'disabled'});
   await page.getByLabel('Job title, keyword or skill').fill('Electrical');
   await page.getByLabel('Town, city or location').fill('Manchester');
   await page.getByRole('button',{name:'Search Jobs'}).click();
   await page.waitForURL(/\/careers\?/);await page.locator('.ce-list .ce-job').first().waitFor();
   assert.equal(new URL(page.url()).searchParams.get('q'),'Electrical');
   assert.equal(new URL(page.url()).searchParams.get('location'),'Manchester');
   await page.getByRole('heading',{name:'Electrical Engineer',exact:true}).waitFor();
   assert.equal(await page.getByRole('heading',{name:'Sales Specialist',exact:true}).count(),0);
   await page.getByLabel('Role or keyword').fill('');
   await page.getByLabel('Location',{exact:true}).fill('');
   await page.getByRole('button',{name:'Search',exact:true}).click();
   assert.equal(await page.locator('.ce-list .ce-job').count(),2);
   await page.getByLabel('Sort opportunities').selectOption('title');
   assert.equal(await page.locator('.ce-job h3').first().textContent(),'Electrical Engineer');
   await page.getByLabel('Role or keyword').fill('unmatched-role');
   await page.getByRole('heading',{name:'No matching opportunities.'}).waitFor();
   await page.getByRole('button',{name:'Clear filters'}).click();
   assert.equal(await page.locator('.ce-list .ce-job').count(),2);
   assert.equal(await page.locator('.ce-job-link').first().getAttribute('href'),'/careers/electrical-engineer-manchester-bfaa55f4');
   assert.equal(await page.locator('.ce-job h3').first().evaluate(el=>getComputedStyle(el).fontWeight),'700');
   assert.equal(await page.locator('.ce-filter>label').first().evaluate(el=>getComputedStyle(el).borderRightWidth),'0px');
   if(width<=1100)assert.equal(await page.locator('.vh-menu-toggle').isVisible(),true);
   await page.screenshot({path:'homepage-qa/careers-'+width+'.png',fullPage:true,animations:'disabled'});
   await assertNoOverflow(page,'careers '+width);
   assert.equal(await page.locator('.vh-header-shell').count(),1);
   assert.equal(await page.locator('.vh-footer-shell').count(),1);
   await page.goto(base+'/employers',{waitUntil:'domcontentloaded'});
   await page.locator('.ve-hero h1').waitFor();
   await assertNoOverflow(page,'employers '+width);
   assert.equal(await page.locator('h1').count(),1);
   assert.equal(await page.locator('.ve-step').count(),4);
   assert.equal(await page.locator('.ve-resource').count(),2);
   assert.equal(await page.locator('.ve-faq-list details').count(),7);
   const pay=page.locator('#advertised-pay');
   assert.equal(await pay.getByRole('heading',{name:'What changes the advertised salary?',exact:true}).count(),1);
   assert.equal(await pay.locator('article.ve-pay-card').count(),3);
   assert.equal(await pay.locator('time').getAttribute('datetime'),'2026-12-15');
   assert.match(await pay.innerText(),/not accepted offers or market averages/);
   assert.equal(await pay.getByRole('link',{name:'See current vacancies'}).getAttribute('href'),'/careers');
   assert.equal(await pay.getByRole('link',{name:'Estimate your fee from an annual salary'}).getAttribute('href'),'/tools/recruitment-fee-calculator');
   const payLayout=await pay.evaluate(el=>{
    const font=node=>getComputedStyle(node).fontFamily;
    return {columns:getComputedStyle(el.querySelector('.ve-pay-grid')).gridTemplateColumns.split(' ').length,heading:font(el.querySelector('h2')),body:font(el.querySelector('.ve-pay-card>p')),reference:font(document.querySelector('.ve-resources h2')),beforeForm:!!(el.compareDocumentPosition(document.querySelector('#vacancy-enquiry'))&Node.DOCUMENT_POSITION_FOLLOWING)};
   });
   assert.equal(payLayout.columns,width<=850?1:3,'salary insights columns '+width);
   assert.equal(payLayout.heading,payLayout.reference,'salary heading matches employer typography');
   assert.equal(payLayout.body,payLayout.reference,'salary body matches employer typography');
   assert.ok(payLayout.beforeForm,'salary insights precede enquiry');
   assert.equal(await page.locator('main > section:last-child').getAttribute('aria-labelledby'),'ve-faq-title','FAQs immediately precede footer');
   assert.ok(await page.locator('#vacancy-enquiry').evaluate(el=>el.nextElementSibling?.classList.contains('ve-faq-bottom')),'enquiry is followed by FAQs');

   assert.equal(await page.locator('.ve-resource[href="/tools/recruitment-fee-calculator"]').count(),1);
   assert.equal(await page.locator('.ve-resource[href="/tools/recruitment-brief-template"]').count(),1);
   await page.waitForFunction(()=>document.querySelector('.vh-header-shell')?.getAttribute('data-nav-blended')==='true');
   await page.locator('.ve-faq-list details').first().locator('summary').click();
   assert.equal(await page.locator('.ve-faq-list details').first().getAttribute('open'),'');
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.screenshot({path:'homepage-qa/employers-'+width+'.png',fullPage:true,animations:'disabled'});
   assert.equal(await page.locator('.ve-hero .ve-eyebrow').textContent(),'Permanent recruitment for UK employers');
   assert.match(await page.locator('.ve-hero-image').evaluate(el=>getComputedStyle(el).backgroundImage),/vorlen-page-05\.webp/);
   await page.mouse.move(0,0);
   await page.waitForFunction(()=>['.vh-header-shell .vh-btn','.ve-hero .ve-button-primary'].every(selector=>{const element=document.querySelector(selector);return element&&!element.matches(':hover')&&getComputedStyle(element).backgroundColor==='rgb(196, 239, 67)'}));
   assert.equal(await page.locator('.vh-header-shell .vh-btn').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(196, 239, 67)');
   assert.equal(await page.locator('.ve-hero .ve-button-primary').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(196, 239, 67)');
   assert.equal(await page.locator('.ve-enquiry-form').count(),1);
   if(width===390){
    let payload,requests=0;
    await page.route('https://vorlen-test.invalid/functions/v1/public-enquiry',async route=>{
     const headers={'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'*','content-type':'application/json'};
     if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
     payload=route.request().postDataJSON();requests++;
     return route.fulfill({status:200,headers,json:requests===1?{ok:false,error:'Test failure'}:{ok:true,reference:'test-reference-123'}});
    });
    await page.locator('.ve-hero a[href="#vacancy-enquiry"]').click();
    const form=page.locator('.ve-enquiry-form');
    await form.getByLabel('Your name *',{exact:true}).fill('Test Employer');
    await form.getByLabel('Work email *',{exact:true}).fill('employer@example.test');
    await form.getByLabel('Company (optional)',{exact:true}).fill('Example Ltd');
    await form.getByLabel('Vacancy / job title (optional)',{exact:true}).fill('Design Engineer');
    await form.getByLabel('Tell us about the vacancy *',{exact:true}).fill('Permanent electrical design engineer in Manchester.');
    await form.getByRole('button',{name:'Send vacancy enquiry'}).click();
    await form.getByRole('alert').waitFor();
    assert.equal(await form.getByRole('alert').textContent(),'Test failure');
    assert.equal(await form.locator('input[name="name"]').inputValue(),'Test Employer');
    await form.getByRole('button',{name:'Send vacancy enquiry'}).click();
    await page.locator('.ve-enquiry-confirm').waitFor();
    assert.equal(requests,2);assert.equal(payload.reason,'employer');assert.equal(payload.role_title,'Design Engineer');assert.equal(payload.source_page,'/employers');assert.equal(payload.website,'');
   }
   await page.goto(base+'/services/permanent-recruitment',{waitUntil:'domcontentloaded'});
   await page.locator('.vr-hero h1').waitFor();
   await assertNoOverflow(page,'permanent recruitment '+width);
   assert.equal(await page.locator('h1').count(),1);
   assert.match(await page.locator('h1').textContent(),/Permanent recruitment for UK employers/);
   assert.equal(await page.locator('.vr-process .ve-step').count(),4);
   assert.equal(await page.locator('.vr-benefit').count(),4);
   assert.equal(await page.locator('.vr-resources .ve-resource').count(),2);
   assert.equal(await page.locator('.vr-faq details').count(),5);
   await page.waitForFunction(()=>document.querySelector('.vh-header-shell')?.getAttribute('data-nav-blended')==='true');
   await page.mouse.move(0,0);
   await page.waitForFunction(()=>getComputedStyle(document.querySelector('.vr-hero .ve-button-primary')).backgroundColor==='rgb(196, 239, 67)');
   assert.equal(await page.locator('.vr-hero h1 span').evaluate(el=>getComputedStyle(el).color),'rgb(196, 239, 67)');
   assert.equal(await page.locator('.vr-hero h1 em').count(),0);
   await page.locator('.vr-hero-photo img').evaluate(img=>img.decode());
   assert.ok(await page.locator('.vr-hero-photo img').evaluate(img=>img.naturalWidth>0&&img.getAttribute('src')==='/images/vorlen-page-07.webp'));
   assert.equal(await page.locator('.vr-hero .ve-button-primary').evaluate(el=>getComputedStyle(el).borderTopLeftRadius),'7px');
   await page.locator('.vr-hero').getByRole('link',{name:'How it works',exact:true}).click();
   await page.waitForURL('**/services/permanent-recruitment#recruitment-process');
   await page.waitForFunction(()=>{const target=document.getElementById('recruitment-process'),header=document.querySelector('.vh-header');if(!target||!header)return false;const r=target.getBoundingClientRect();return r.top>=header.getBoundingClientRect().bottom-2&&r.top<window.innerHeight&&document.activeElement===target});
   // Anchor positioning keeps its heading below the sticky header. Separately scroll
   // the light section under the header to verify the real colour-switching behaviour.
   await scrollUnderHeader('.vr-process');
   await page.waitForFunction(()=>document.querySelector('.vh-header-shell')?.getAttribute('data-nav-tone')==='light');
   await page.locator('.vr-final').evaluate(el=>window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top+8,behavior:'instant'}));
   await page.waitForFunction(()=>document.querySelector('.vh-header-shell')?.getAttribute('data-nav-tone')==='dark'&&document.querySelector('.vh-header-shell')?.getAttribute('data-nav-blended')==='false');
   const finalBounds=await page.locator('.vr-final').evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,bottom:el.getBoundingClientRect().bottom,viewport:document.documentElement.clientWidth,radius:getComputedStyle(el).borderTopLeftRadius}));
   assert.ok(Math.abs(finalBounds.left)<=1&&Math.abs(finalBounds.right-finalBounds.viewport)<=1);
   assert.equal(finalBounds.radius,'0px');
   const footerTop=await page.locator('.vh-footer-shell').evaluate(el=>el.getBoundingClientRect().top);
   assert.ok(Math.abs(footerTop-finalBounds.bottom)<=1);
   assert.equal(new URL(page.url()).hash,'#recruitment-process');
   await page.locator('.vr-faq details').first().locator('summary').click();
   assert.equal(await page.locator('.vr-faq details').first().getAttribute('open'),'');
   await page.locator('.vr-guidance summary').click();
   assert.equal(await page.locator('.vr-guidance a[href="/services/candidate-sourcing"]').count(),1);
   await assertNoOverflow(page,'permanent expanded '+width);
   await page.locator('.vr-guidance summary').click();
   await page.locator('.vr-faq details').first().locator('summary').click();
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.screenshot({path:'homepage-qa/permanent-recruitment-'+width+'.png',fullPage:true,animations:'disabled'});
   await page.goto(base+'/contact?reason=candidate',{waitUntil:'domcontentloaded'});
   await page.locator('.vc-hero h1').waitFor();
   await assertNoOverflow(page,'contact '+width);
   const contactLayout=await page.evaluate(()=>{const grid=document.querySelector('.vc-grid'),footer=document.querySelector('.vh-footer-shell');return {columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,footerBottom:footer.getBoundingClientRect().bottom+scrollY,documentHeight:document.documentElement.scrollHeight,viewportHeight:innerHeight}});
   assert.equal(contactLayout.columns,width<=850?1:2,'contact responsive grid '+width);
   assert.ok(contactLayout.footerBottom>=contactLayout.viewportHeight-2&&Math.abs(contactLayout.footerBottom-contactLayout.documentHeight)<=2,'contact footer reaches page bottom '+width);
   await page.waitForFunction(()=>document.querySelector('.vh-header-shell')?.getAttribute('data-nav-blended')==='true');
   assert.equal(await page.locator('h1').count(),1);
   assert.equal(await page.locator('.vh-footer-shell').count(),1);
   const contactForm=page.locator('.vc-form');
   assert.deepEqual(await contactForm.locator('.vc-reason span').allTextContents(),['Hiring talent','Candidate enquiry','Recruitment partnership']);
   if(width<=850){
    const buttonSize=await contactForm.getByRole('button',{name:'Send enquiry',exact:true}).evaluate(el=>({button:el.getBoundingClientRect().width,form:el.closest('form').getBoundingClientRect().width}));
    assert.ok(Math.abs(buttonSize.button-buttonSize.form)<=1,'full-width contact submit '+width);
   }
   assert.equal(await page.locator('.cookie-settings-floating').count(),0,'no redundant floating cookie control');
   const footerSettings=page.locator('footer').getByRole('button',{name:'Cookie settings',exact:true});
   assert.equal(await footerSettings.count(),1);
   await footerSettings.focus();
   await page.keyboard.press('Enter');
   await page.getByRole('heading',{name:'Privacy preferences',exact:true}).waitFor();
   await page.getByRole('button',{name:'Reject optional',exact:true}).click();
   await page.locator('.website-privacy').waitFor({state:'hidden'});
   await page.waitForFunction(()=>document.activeElement?.matches('footer .cookie-settings-link'));
   assert.equal(await page.locator('.cookie-settings-floating').count(),0);
   assert.equal(await contactForm.locator('input[value="candidate"]').isChecked(),true);
   assert.equal(await contactForm.locator('input[name="role_title"]').count(),0);
   await contactForm.locator('input[value="partner"]').check();
   assert.equal(await contactForm.locator('input[name="role_title"]').count(),0);
   await contactForm.locator('input[value="employer"]').check();
   assert.equal(await contactForm.locator('input[name="role_title"]').count(),1);
   if(width===390){
    let contactPayload,contactRequests=0;
    await page.route('https://vorlen-test.invalid/functions/v1/public-enquiry',async route=>{
     const headers={'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'*','content-type':'application/json'};
     if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
     contactPayload=route.request().postDataJSON();contactRequests++;
     return route.fulfill({status:200,headers,json:contactRequests===1?{ok:false,error:'Test failure'}:contactRequests===2?{ok:true}:{ok:true,reference:'contact-test-reference'}});
    });
    await contactForm.locator('input[name="name"]').fill('Contact QA');
    await contactForm.locator('input[name="email"]').fill('qa@example.test');
    await contactForm.locator('input[name="role_title"]').fill('Test engineer');
    await contactForm.locator('textarea').fill('Test vacancy enquiry for browser validation.');
    await contactForm.getByRole('button',{name:'Send enquiry'}).click();
    await contactForm.getByRole('alert').waitFor();
    assert.equal(await contactForm.getByRole('alert').textContent(),'Test failure');
    assert.equal(await contactForm.locator('input[name="name"]').inputValue(),'Contact QA');
    await contactForm.getByRole('button',{name:'Send enquiry'}).click();
    await contactForm.getByRole('alert').waitFor();
     assert.equal(await page.locator('.vc-success').count(),0);
     await contactForm.getByRole('button',{name:'Send enquiry'}).click();
     await page.locator('.vc-success').waitFor();
     assert.equal(contactRequests,3);assert.equal(contactPayload.reason,'employer');assert.equal(contactPayload.role_title,'Test engineer');assert.equal(contactPayload.source_page,'/contact');
   }
   await page.goto(base+'/contact?reason=partner',{waitUntil:'domcontentloaded'});
   await page.locator('.vc-form').waitFor();
   assert.equal(await page.locator('.vc-form input[value="partner"]').isChecked(),true);
   await page.screenshot({path:'homepage-qa/contact-'+width+'.png',fullPage:true,animations:'disabled'});
   assert.deepEqual(errors,[],'JavaScript errors '+width);
   if(width===390||width===1440){
    for(const path of [...Object.keys(growthPages),"/sectors/transport-logistics-recruitment-cheshire","/guides/how-to-hire-hgv-drivers","/tools/recruitment-brief-template","/sectors/telesales-recruitment","/sectors/childrens-residential-care-recruitment","/tools/recruitment-fee-calculator","/sectors/electrical-design-engineer-recruitment","/sectors/hgv-driver-recruitment","/candidates","/guides/choosing-a-recruitment-agency","/guides/employer-recruitment-questions","/services/candidate-sourcing","/services/recruitment-for-smes","/sectors/technology","/sectors/sales-business-development","/sectors/finance-accounting","/sectors/engineering","/partners","/locations/manchester","/locations/greater-manchester","/our-approach"]){
     await page.goto(base+path,{waitUntil:'domcontentloaded'});
     await page.locator('.vs-page h1').waitFor();
     await assertNoOverflow(page,path+' '+width);
     assert.equal(await page.locator('h1').count(),1,path);
     assert.equal(await page.locator('.vh-footer-shell').count(),1,path+' footer');
     if(growthPages[path]){
      await page.locator('#page-jsonld').waitFor({state:'attached'});
      assert.deepEqual(JSON.parse(await page.locator('#page-jsonld').textContent()),growthSchema(path));
      assert.equal(await page.locator('main .ve-hero a[href="/contact?reason=employer"]').count(),1);
      assert.equal(await page.locator('main .vs-faq details').count(),growthPages[path].faq.length);
      assert.equal(await page.locator('main .ve-hero a[href="/tools/recruitment-brief-template"]').count(),1);
     }
     if(path==='/tools/recruitment-fee-calculator'){await page.locator('#fee-salary').fill('50000');await page.locator('#fee-compare').fill('20');assert.match(await page.locator('.fee-result-vorlen').textContent(),/7,500/);}
     if(path==='/tools/recruitment-brief-template'){await page.locator('#brief-title').fill('Test engineer');assert.match(await page.locator('#brief-output').inputValue(),/Test engineer/);}
     const faq=page.locator('.vs-faq details').first();await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),'');
     await page.screenshot({path:'homepage-qa/public-'+path.replaceAll('/','-')+'-'+width+'.png',fullPage:true,animations:'disabled'});
    }
    assert.deepEqual(errors,[],'public route JavaScript errors '+width);
   }
   if(width===390||width===1440){
    for(const [path,selector] of [['/about','.vs-about'],['/careers','.vs-careers']]){
     await page.goto(base+path,{waitUntil:'domcontentloaded'});
     await page.locator(selector+' h1').waitFor();
     await assertNoOverflow(page,path+' '+width);
     assert.equal(await page.locator('h1').count(),1);
     assert.equal(await page.locator('.vh-footer-shell').count(),1);
     await page.screenshot({path:'homepage-qa/public-'+path.replaceAll('/','-')+'-'+width+'.png',fullPage:true,animations:'disabled'});
    }
   }
   if(width===390||width===1440){
    for(const path of ['/candidate-terms','/accessibility','/privacy','/vorlen-connect/privacy','/login','/forgot-password','/unknown-design-test']){
     await page.goto(base+path,{waitUntil:'domcontentloaded'});
     await page.locator('h1').waitFor();
     await assertNoOverflow(page,path+' '+width);
     assert.equal(await page.locator('h1').count(),1,path);
     if(!['/login','/forgot-password'].includes(path))assert.equal(await page.locator('.vh-footer-shell').count(),1,path+' footer');
     await page.screenshot({path:'homepage-qa/public-'+path.replaceAll('/','-')+'-'+width+'.png',fullPage:true,animations:'disabled'});
    }
    assert.deepEqual(errors,[],'public document and authentication route errors '+width);
   }
   if(width===390||width===1440){
    // Exercise legacy URL compatibility separately from layout measurement. The legacy
    // route triggers a second async job load on canonical navigation, which can detach
    // a fieldset between locator resolution and computed-style measurement.
    const canonicalJobUrl=base+'/careers/'+publicJobSlug(fixture[0]);
    await page.goto(base+'/careers/electrical-engineer-manchester',{waitUntil:'domcontentloaded'});
    await page.waitForURL(canonicalJobUrl);
    await page.goto(canonicalJobUrl,{waitUntil:'load'});
    await page.locator('.vs-job h1').waitFor();
    assert.match(await page.locator('.vs-job h1').textContent(),/Electrical Engineer/);
    await assertNoOverflow(page,'job detail '+width);
    assert.equal(await page.locator('.job-application-form').count(),1);
    await assertApplicationSpacing(page,width,1);
    assert.equal(await page.locator('.vh-footer-shell').count(),1);
    assert.equal(await page.locator('.cookie-settings-floating').count(),0);
    await page.locator('.job-application-form').getByRole('button',{name:'Continue'}).click();
    await page.locator('.job-application-form [role="alert"]').waitFor();
    await assertApplicationSpacing(page,width,1);
    await page.screenshot({path:'homepage-qa/public-job-'+width+'.png',fullPage:true,animations:'disabled'});
    if(width===390||width===1440){
     let applicationRequests=0;
     await page.route('https://vorlen-test.invalid/functions/v1/submit-application',async route=>{
      const headers={'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'*','content-type':'application/json'};
      if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
      applicationRequests++;const payload=route.request().postData()||'';
      assert.ok(payload.includes('qa-candidate@example.test'));assert.ok(payload.includes('qa-cv.pdf'));assert.ok(payload.includes('bfaa55f4-e1c0-4f5a-a603-6837a94f66cb'));
      assert.ok(!payload.includes('postal_address')&&!payload.includes('age_band'),'the application no longer sends the postal address or age record');
      return route.fulfill({status:200,headers,json:applicationRequests===1?{ok:true}:{ok:true,application_id:'fixture-application',mode:'apply',portal_url:'https://www.vorlen.co.uk/candidate?token=fixture'}});
     });
     const application=page.locator('.job-application-form');
     assert.equal(await application.getByLabel(/Postal address/).count(),0,'step 1 no longer asks for a postal address');
     assert.equal(await application.getByLabel(/Age record/).count(),0,'step 1 no longer asks for an age record');
     await application.getByLabel('First name',{exact:true}).fill('QA');
     await application.getByLabel('Last name',{exact:true}).fill('Candidate');
     await application.getByLabel('Email',{exact:true}).fill('qa-candidate@example.test');
     await application.getByRole('button',{name:'Continue'}).click();
     await application.getByRole('heading',{name:'Finish and submit'}).waitFor();
     await assertApplicationSpacing(page,width,2);
     assert.equal(await application.locator('input[type=file]').getAttribute('required'),null,'CV is optional');
     assert.equal(await application.getByText('No CV attached').count(),1,'review shows when no CV is attached');
     await application.locator('input[type=file]').setInputFiles({name:'qa-cv.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic browser fixture')});
     await page.screenshot({path:'homepage-qa/application-review-'+width+'.png',fullPage:true,animations:'disabled'});
     await application.getByRole('checkbox').nth(0).check();
     await application.getByRole('checkbox').nth(1).check();
     await application.getByRole('button',{name:'Submit application'}).click();
     await application.getByRole('alert').waitFor();
     assert.equal(applicationRequests,1);
     await application.getByRole('button',{name:'Submit application'}).click();
     await page.getByRole('heading',{name:'Application received'}).waitFor();
     assert.equal(applicationRequests,2);
     assert.equal(await page.getByRole('link',{name:'Complete my record'}).count(),1,'success offers the secure link to complete the record');
    }
    await page.route('https://vorlen-test.invalid/rest/v1/campaigns*',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},json:{id:'test-campaign',name:'Test campaign',slug:'test-campaign',status:'active',headline:'Find your next engineering role',subheadline:'Test vacancy campaign',cta_text:'View opportunity',job_id:null}}));
    await page.goto(base+'/campaign/test-campaign?utm_source=facebook',{waitUntil:'domcontentloaded'});
    await page.locator('.vs-campaign h1').waitFor();
    await assertNoOverflow(page,'campaign '+width);
    assert.equal(await page.locator('.vh-footer-shell').count(),1);
    assert.match(await page.locator('.public-jobs a').first().getAttribute('href'),/utm_source=facebook/);
    assert.equal(await page.locator('.cookie-settings-floating').count(),0);
    await page.screenshot({path:'homepage-qa/public-campaign-'+width+'.png',fullPage:true,animations:'disabled'});
    assert.deepEqual(errors,[],'public opportunity errors '+width);
   }
   console.log('PASS',width,'homepage, navigation, FAQ, resource links, search and careers');
  }finally{await context.close()}
 }
}finally{await browser.close()}
