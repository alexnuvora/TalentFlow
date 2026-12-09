import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base='http://127.0.0.1:4174';
const html=await (await fetch(base)).text();
assert.match(html,/data-home-prerender="true"/);
assert.match(html,/id="home-title"/);
// Confirm canonical slashless URLs really serve their generated HTML over HTTP.
const sitemapResponse=await fetch(base+'/sitemap.xml');
assert.equal(sitemapResponse.status,200);
const sitemap=await sitemapResponse.text();
const urls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]));
assert.ok(urls.some(u=>u.pathname==='/contact'));
for(const url of urls){
 const response=await fetch(base+url.pathname,{headers:{accept:'text/html'}});
 assert.equal(response.status,200,url.pathname);
 const html=await response.text();
 assert.ok(html.includes('<link rel="canonical" href="'+url.href+'"'),url.pathname+' canonical served over HTTP');
 if(url.pathname!=='/')assert.match(html,/data-public-prerender="true"/,url.pathname);
}
const privateHtml=await (await fetch(base+'/login',{headers:{accept:'text/html'}})).text();
assert.match(privateHtml,/<meta name="robots" content="noindex,nofollow"/);
assert.doesNotMatch(privateHtml,/data-home-prerender="true"/);
const browser=await chromium.launch({headless:true});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1});
  const page=await context.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/hydrat|minified React error #4[12]/i.test(m.text()))errors.push(m.text())});
  page.on('request',request=>requests.push(request.url()));
  await context.route('https://vorlen-test.invalid/**',r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},json:[]}));
  await context.route('https://www.bestratedcompany.co.uk/badge/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="64"/>'}));
  // Inspect actual HTML before any JavaScript; the visible content is not a crawler-only shell.
  const staticPage=await context.newPage();
  await staticPage.route('**/*.js',r=>r.abort());
  await staticPage.goto(base,{waitUntil:'domcontentloaded'});
  await staticPage.locator('.vh-hero h1').waitFor({state:'visible'});
  assert.equal(await staticPage.locator('h1').count(),1);
  const hero=staticPage.locator('img.vh-hero-photo');await hero.evaluate(img=>img.decode());
  const heroSrc=await hero.evaluate(img=>img.currentSrc);
  assert.equal(heroSrc.startsWith('data:image/webp;base64,'),width<=850,'mobile selects embedded photo; desktop selects external responsive photo');
  assert.equal(await staticPage.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/home-optimized/hero-')||r.name.endsWith('/images/vorlen-hero-colleague.webp'))),width>850,'no duplicate mobile image request');
  async function assertPreferredSource(target){
   const button=target.getByRole('link',{name:'Add Vorlen to preferred sources',exact:true});
   assert.equal(await button.getAttribute('href'),'https://www.google.com/preferences/source?q=www.vorlen.co.uk');
   const style=await button.evaluate(el=>{const c=getComputedStyle(el);return {display:c.display,radius:parseFloat(c.borderTopLeftRadius),padding:parseFloat(c.paddingLeft),gap:parseFloat(c.columnGap),border:parseFloat(c.borderTopWidth),weight:Number(c.fontWeight),align:c.alignItems,background:c.backgroundColor,height:el.getBoundingClientRect().height,width:el.getBoundingClientRect().width}});
   // Flex items are blockified by the parent flex container: inline-flex computes to flex.
   assert.ok(['flex','inline-flex'].includes(style.display),'preferred source flex layout: '+style.display);
   assert.ok(style.radius>=20&&style.padding>=9&&style.gap>=8&&style.border>=1&&style.weight>=600,'preferred source pill styles: '+JSON.stringify(style));
   assert.equal(style.align,'center','icon and label vertically aligned');
   assert.equal(style.background,'rgb(255, 255, 255)','white preferred source button');
   assert.ok(style.height>=44&&style.width<=width,'preferred source fits viewport with accessible target');
  }
  await assertPreferredSource(staticPage);
  const consent=staticPage.locator('.website-privacy');
  const staticConsent=await consent.boundingBox();
  assert.ok(staticConsent&&staticConsent.height>0,'Consent notice is visible before JS');
  assert.ok(Math.abs(900-staticConsent.y-staticConsent.height-(width<=700?8:16))<2,'Consent notice is anchored to viewport before hydration');
  await staticPage.close();
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('.vh-job-grid')&&!document.querySelector('.vh-job-grid').innerText.includes('Loading current'));
  assert.equal(await page.locator('img.vh-hero-photo').evaluate(img=>img.currentSrc.startsWith('data:image/webp;base64,')),width<=850,'hydration retains selected hero');
  await assertPreferredSource(page);
  assert.equal(requests.some(url=>/\/assets\/(?:App|supabase)-[^/]+\.js(?:\?|$)/i.test(url)),false,'Anonymous homepage should not download workspace routes or Supabase SDK');
  const liveConsent=await page.locator('.website-privacy').boundingBox();
  assert.ok(liveConsent&&Math.abs(liveConsent.y-staticConsent.y)<2&&Math.abs(liveConsent.height-staticConsent.height)<2,'Consent geometry stays stable across hydration');
  console.log('PASS preferred sources button styles before and after hydration '+width);
  await page.getByRole('button',{name:'Reject optional',exact:true}).click();
  await page.getByLabel('Job title, keyword or skill').fill('Engineer');
  await page.getByRole('button',{name:'Search Jobs'}).click();
  await page.waitForURL('**/careers?**');
  assert.deepEqual(errors,[]);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('.vh-job-grid')&&!document.querySelector('.vh-job-grid').innerText.includes('Loading current'));
  // Prerendered vacancies are now ready before hydration; wait for the consent effect itself.
  await page.getByRole('button',{name:'Reject optional',exact:true}).waitFor({state:'hidden'});
  assert.equal(await page.getByRole('button',{name:'Reject optional',exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('vorlen_privacy_v1')||'null')?.analytics),false);
  assert.deepEqual(errors,[]);
  console.log('PASS production prerender, hydration, responsive layout, search and stored consent '+width);
  await context.close();
 }

 // Compare authenticated restoration against the same compiled static header.
 for(const width of [1024,1440]){
  const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1});
  const now=Math.floor(Date.now()/1000),uid='11111111-1111-4111-8111-111111111111';
  const user={id:uid,aud:'authenticated',role:'authenticated',email:'qa-session@example.test',app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()};
  const access_token=[{alg:'HS256',typ:'JWT'},{sub:uid,aud:'authenticated',role:'authenticated',exp:now+3600,iat:now}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.')+'.fixture';
  const session={access_token,refresh_token:'fixture-refresh',token_type:'bearer',expires_in:3600,expires_at:now+3600,user};
  await context.route('https://vorlen-test.invalid/**',route=>{
   const url=new URL(route.request().url());
   const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'};
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   return route.fulfill({status:200,headers,json:url.pathname==='/auth/v1/user'?user:url.pathname==='/auth/v1/token'?session:[]});
  });
  const staticPage=await context.newPage();
  await staticPage.route('**/*.js',r=>r.abort());
  await staticPage.goto(base,{waitUntil:'load'});
  const before=await staticPage.locator('#home-navigation').boundingBox(),slotBefore=await staticPage.locator('.vh-workspace-link').boundingBox();
  assert.ok(before&&slotBefore,'Static navigation visible at '+width);
  await staticPage.close();
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(value=>localStorage.setItem('sb-vorlen-test-auth-token',JSON.stringify(value)),session);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  const workspace=page.locator('.vh-workspace-link');
  await page.waitForFunction(()=>document.querySelector('.vh-workspace-link')?.textContent==='My workspace');
  const after=await page.locator('#home-navigation').boundingBox(),slotAfter=await workspace.boundingBox();
  assert.ok(after&&slotAfter,'Restored navigation visible');
  for(const key of ['x','y','width','height']){
   assert.ok(Math.abs(before[key]-after[key])<=1,'Authenticated navigation '+key+' stable at '+width);
   assert.ok(Math.abs(slotBefore[key]-slotAfter[key])<=1,'Workspace slot '+key+' stable at '+width);
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'No desktop overflow after auth');
  assert.deepEqual(errors,[],'No errors restoring session');
  console.log('PASS compiled authenticated header stability '+width);
  await context.close();
 }
 // A compiled direct contact visit must be responsive before JS and after the app starts.
 for(const {width,height,touch} of [{width:390,height:844,touch:true},{width:980,height:1800,touch:true},{width:1440,height:1800,touch:false}]){
  const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1});
  await context.route('https://vorlen-test.invalid/**',r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},json:[]}));
  const mobile=width<=850||touch&&width<=1024;
  const assertContact=async(page,label)=>{
   const layout=await page.evaluate(()=>{
    const grid=document.querySelector('.vc-grid'),card=document.querySelector('.vc-card'),info=document.querySelector('.vc-info'),footer=document.querySelector('.vh-footer-shell'),button=document.querySelector('.vc-form button[type=submit]'),form=document.querySelector('.vc-form'),menu=document.querySelector('.vh-menu-toggle');
    const box=e=>e.getBoundingClientRect();
    return {columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,fields:getComputedStyle(document.querySelector('.vc-fields')).gridTemplateColumns.split(' ').length,cardBottom:box(card).bottom,infoTop:box(info).top,footerBottom:box(footer).bottom+scrollY,documentHeight:document.documentElement.scrollHeight,viewportHeight:innerHeight,buttonWidth:box(button).width,formWidth:box(form).width,menuVisible:getComputedStyle(menu).display!=='none',overflow:document.documentElement.scrollWidth-innerWidth,viewport:document.querySelector('meta[name=viewport]')?.content};
   });
   assert.ok(layout.viewport?.includes('width=device-width'),label+' viewport metadata');
   assert.equal(layout.columns,mobile?1:2,label+' contact columns');
   assert.equal(layout.menuVisible,mobile,label+' compact navigation');
   assert.ok(layout.overflow<=2,label+' no horizontal overflow');
   assert.ok(layout.footerBottom>=layout.viewportHeight-2&&Math.abs(layout.footerBottom-layout.documentHeight)<=2,label+' footer reaches document bottom');
   if(mobile){assert.equal(layout.fields,1,label+' single-column form');assert.ok(layout.cardBottom<=layout.infoTop+2,label+' form before information');assert.ok(Math.abs(layout.buttonWidth-layout.formWidth)<=2,label+' full-width submit')}
  };
  const staticPage=await context.newPage();
  await staticPage.route('**/*.js',r=>r.abort());
  const response=await staticPage.goto(base+'/contact',{waitUntil:'load'});
  assert.equal(response?.status(),200);
  assert.match(await response.text(),/class="vc-form"/,'Raw contact form must be served at canonical URL');
  await staticPage.locator('.vc-form').waitFor();
  assert.equal(await staticPage.locator('[data-public-prerender="true"]').count(),1,'Contact has real prerendered markup');
  await assertContact(staticPage,'prerendered contact '+width);
  await staticPage.close();
  const page=await context.newPage();
  await page.goto(base+'/contact?reason=partner',{waitUntil:'domcontentloaded'});
  await page.locator('.vc-form input[value="partner"]:checked').waitFor({state:'attached'});
  await assertContact(page,'interactive contact '+width);
  if(mobile){await page.getByRole('button',{name:'Open menu',exact:true}).click();await page.getByRole('navigation',{name:'Primary navigation'}).waitFor({state:'visible'});await page.getByRole('button',{name:'Close menu',exact:true}).click()}
  console.log('PASS compiled contact responsiveness and footer '+width+(touch?' touch':' desktop'));
  await context.close();
 }
 // Campaign direct loads must render the actual public page, not an error boundary.
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1});
  const campaign={id:'11111111-1111-4111-8111-111111111111',name:'HGV recruitment',slug:'hgv-class-1-drivers-widnes-54k',status:'active',headline:'HGV Class 1 Drivers – Widnes',subheadline:'£54,000 per year',cta_text:'View opportunity',job_id:'22222222-2222-4222-8222-222222222222'};
  const referral={id:'f5aba76e-69d6-4555-a2ad-6a4152581e94',campaign_id:campaign.id,slug:'hgv-class-1-widnes-54k',source:'referral',medium:'referral',campaign:'hgv-class-1-widnes-54k',content:'hgv-driver-referral',active:true};
  const job={id:campaign.job_id,title:'HGV Class 1 Driver',slug:'hgv-test-job',location:'Widnes',employment_type:'permanent',status:'published'};
  await context.route('https://vorlen-test.invalid/**',route=>{
   const url=new URL(route.request().url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'};
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   const rows=url.pathname==='/rest/v1/campaigns'?[campaign]:url.pathname==='/rest/v1/campaign_links'?[referral]:url.pathname==='/rest/v1/jobs'?[job]:[];
   return route.fulfill({status:200,headers,json:rows});
  });
  const page=await context.newPage(),errors=[],cssFailures=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>{if(r.resourceType()==='stylesheet')cssFailures.push(r.url())});
  page.on('response',r=>{if(r.request().resourceType()==='stylesheet'&&r.status()>=400)cssFailures.push(r.url()+': '+r.status())});
  const path='/campaign/'+campaign.slug+'?link='+referral.slug+'&utm_source=referral';
  const response=await page.goto(base+path,{waitUntil:'load'});
  assert.equal(response?.status(),200);
  const raw=await response.text();
  assert.match(raw,/rel="stylesheet" href="\/assets\/LegacyRouteStyles-[^"]+\.css"/,'Legacy styles must be in the initial campaign HTML');
  assert.match(raw,/vorlen-referral-logo\.png/);
  await page.getByRole('heading',{name:campaign.headline,exact:true}).waitFor();
  await page.getByRole('heading',{name:job.title,exact:true}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'Something went wrong',exact:true}).count(),0);
  assert.ok(await page.evaluate(()=>[...document.styleSheets].some(s=>s.href&&/LegacyRouteStyles-.*\.css/.test(s.href))),'Legacy stylesheet actually applied');
  const cta=new URL(await page.getByRole('link',{name:'View opportunity',exact:true}).getAttribute('href'),base);
  assert.equal(cta.searchParams.get('ref'),referral.slug);
  assert.equal(cta.searchParams.get('utm_source'),'referral');
  assert.deepEqual(cssFailures,[]);assert.deepEqual(errors,[]);
  await context.close();
  console.log('PASS compiled campaign CSS and application attribution '+width);
 }
}finally{await browser.close()}
