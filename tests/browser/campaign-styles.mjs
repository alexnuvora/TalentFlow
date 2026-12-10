import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import {campaignStyleEntries,routeStyles} from '../../scripts/route-styles.mjs';
import {hgvCampaignPath} from '../../scripts/campaign-share.mjs';
const base='http://127.0.0.1:4174';
const manifest=JSON.parse(await readFile(new URL('../../dist/.vite/manifest.json',import.meta.url),'utf8'));
const styles=routeStyles(manifest,campaignStyleEntries);
assert.ok(styles.length);
const campaign={id:'11111111-1111-4111-8111-111111111111',slug:hgvCampaignPath.split('/').pop(),name:'HGV test campaign',headline:'HGV Class 1 Drivers – Widnes',subheadline:'Fixture vacancy',status:'active',cta_text:'View opportunity',job_id:'22222222-2222-4222-8222-222222222222'};
const link={id:'f5aba76e-69d6-4555-a2ad-6a4152581e94',campaign_id:campaign.id,slug:'hgv-class-1-widnes-54k',source:'referral',medium:'referral',campaign:'hgv-class-1-widnes-54k',content:'hgv-driver-referral',active:true};
const job={id:campaign.job_id,title:'HGV Class 1 Driver',slug:'hgv-test-vacancy',location:'Widnes',employment_type:'permanent',status:'published'};
const query=new URLSearchParams({link:link.slug,utm_source:link.source,utm_medium:link.medium,utm_campaign:link.campaign,utm_content:link.content});
const code=Buffer.from(link.id.replace(/-/g,''),'hex').toString('base64url');
const browser=await chromium.launch({headless:true});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900}});
  await context.route('https://vorlen-test.invalid/**',route=>{
   const url=new URL(route.request().url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'};
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   const data=url.pathname.endsWith('/campaigns')?[campaign]:url.pathname.endsWith('/campaign_links')?[link]:url.pathname.endsWith('/jobs')?[job]:[];
   return route.fulfill({status:200,headers,json:data});
  });
  for(const route of [hgvCampaignPath+'?'+query,'/r/'+code]){
   const page=await context.newPage(),errors=[],badStyles=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(/Unable to preload CSS|Vorlen render failure/.test(m.text()))errors.push(m.text())});
   page.on('requestfailed',r=>{if(r.resourceType()==='stylesheet')badStyles.push(r.url())});
   page.on('response',r=>{if(r.request().resourceType()==='stylesheet'&&r.status()>=400)badStyles.push(r.url())});
   const response=await page.goto(base+route,{waitUntil:'domcontentloaded'});
   assert.equal(response.status(),200);
   const initial=await response.text();
   for(const file of styles)assert.ok(initial.includes('href="/'+file+'"'),route+' initial CSS '+file);
   await page.locator('.campaign-hero h1').waitFor({state:'visible'});
   await page.locator('.public-jobs article').waitFor({state:'visible'});
   assert.equal(new URL(page.url()).pathname,hgvCampaignPath);
   for(const [key,value] of query)assert.equal(new URL(page.url()).searchParams.get(key),value);
   const cta=page.locator('.public-jobs article a');
   const href=new URL(await cta.getAttribute('href'),base);
   assert.equal(href.pathname,'/careers/'+job.slug);
   assert.equal(href.searchParams.get('ref'),link.slug);
   assert.equal(href.searchParams.get('utm_content'),link.content);
   for(const file of styles){
    const response=await page.request.get(base+'/'+file);
    assert.equal(response.status(),200);
    assert.match(response.headers()['content-type'],/text\/css/i);
    assert.ok(await page.evaluate(file=>Array.from(document.styleSheets).some(s=>s.href&&new URL(s.href).pathname==='/'+file),file),'Stylesheet applied '+file);
   }
   assert.equal(await page.getByRole('heading',{name:'Something went wrong'}).count(),0);
   assert.deepEqual(errors,[]);assert.deepEqual(badStyles,[]);
   await page.close();
  }
  await context.close();
  console.log('PASS compiled campaign and UUID referral styles, rendering and attribution '+width);
 }
}finally{await browser.close()}
