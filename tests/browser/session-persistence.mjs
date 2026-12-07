import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base='http://127.0.0.1:4173',backend='https://vorlen-test.invalid';
const browser=await chromium.launch({headless:true}),context=await browser.newContext(),page=await context.newPage();
const uid='11111111-1111-4111-8111-111111111111',now=Math.floor(Date.now()/1000);
const user={id:uid,aud:'authenticated',role:'authenticated',email:'qa-session@example.test',app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()};
const jwt=[{alg:'HS256',typ:'JWT'},{sub:uid,aud:'authenticated',role:'authenticated',exp:now+3600,iat:now}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.')+'.fixture';
let passwords=0;
await context.route(backend+'/**',async route=>{
 const url=new URL(route.request().url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'};
 if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
 let json=[];
 if(url.pathname==='/auth/v1/token'){if(url.searchParams.get('grant_type')==='password')passwords++;json={access_token:jwt,refresh_token:'fixture-refresh',token_type:'bearer',expires_in:3600,expires_at:now+3600,user};}
 else if(url.pathname==='/auth/v1/user')json=user;
 else if(url.pathname==='/rest/v1/profiles')json={role:'viewer',client_id:'fixture-client',company_id:'fixture-company'};
 else if(url.pathname.endsWith('/client_portal_data'))json={candidates:[],interviews:[]};
 return route.fulfill({status:200,headers,json});
});
await context.route('https://example.test/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<h1>External website</h1>'}));
try{
 await page.goto(base+'/login');
 await page.getByLabel('Work email').fill('qa-session@example.test');
 await page.locator('input[autocomplete="current-password"]').fill('synthetic-password-only');
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await page.waitForURL('**/client');
 assert.equal(passwords,1);
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('sb-')&&k.endsWith('-auth-token'))),true,'workspace session stored');
 await page.goto('https://example.test/');
 await page.goto(base+'/');
 await page.locator('.vh-header-shell a[href="/login"]').filter({hasText:'My workspace'}).waitFor({state:'attached'});
 await page.goto(base+'/login');
 await page.waitForURL('**/client');
 assert.equal(passwords,1,'returning user should not submit credentials again');
 await page.reload();
 await page.waitForURL('**/client');
 await page.waitForTimeout(500);
 assert.equal(new URL(page.url()).pathname,'/client');
 assert.equal(passwords,1);
 await page.goto(base+'/login?redirect='+encodeURIComponent('/client?from=return'));
 await page.waitForURL('**/client?from=return');
 assert.equal(passwords,1);
 await page.evaluate(()=>{for(const k of Object.keys(localStorage))if(k.startsWith('sb-')&&k.endsWith('-auth-token'))localStorage.removeItem(k)});
 await page.goto(base+'/login');
 await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();
 console.log('PASS session restore after leaving site, reload and safe return URL; signed-out login');
}catch(error){console.error('Session test failed at',page.url(),(await page.locator('body').innerText().catch(()=>'' )).slice(0,1200));throw error}finally{await context.close();await browser.close()}
