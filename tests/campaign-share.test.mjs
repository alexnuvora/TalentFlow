import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {campaignShareHtml,campaignShareImage,hgvCampaignPath} from '../scripts/campaign-share.mjs';
const template=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const vercel=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
test('campaign share shell is crawler-ready without changing the SPA boot or indexing policy',()=>{
 for(const hgv of [false,true]){
  const html=campaignShareHtml(template,{hgv});
  assert.match(html,/<meta name="robots" content="noindex,nofollow,noarchive,nosnippet"/);
  assert.equal((html.match(/property="og:image"/g)||[]).length,1);
  assert.ok(html.includes('property="og:image" content="https://www.vorlen.co.uk'+campaignShareImage+'"'));
  assert.ok(html.includes('name="twitter:image" content="https://www.vorlen.co.uk'+campaignShareImage+'"'));
  assert.match(html,/property="og:image:alt" content="Vorlen logo"/);
  assert.equal(html.split('</head>')[1],template.split('</head>')[1]);
  assert.doesNotMatch(html,/property="og:url" content="https:\/\/www\.vorlen\.co\.uk\/"/);
  if(hgv){assert.match(html,/HGV Class 1 Drivers – Widnes \| £54,000 per year/);assert.ok(html.includes('rel="canonical" href="https://www.vorlen.co.uk'+hgvCampaignPath+'"'));}
  else{assert.doesNotMatch(html,/rel="canonical"/);assert.doesNotMatch(html,/property="og:url"/);}
 }
});
test('referral redirect and every attribution parameter remain intact',()=>{
 const redirect=vercel.redirects.find(x=>x.source==='/r/hgv54k');
 assert.equal(redirect.permanent,false);
 const url=new URL(redirect.destination,'https://www.vorlen.co.uk');
 assert.equal(url.pathname,hgvCampaignPath);
 assert.deepEqual(Object.fromEntries(url.searchParams),{link:'hgv-class-1-widnes-54k',utm_source:'referral',utm_medium:'referral',utm_campaign:'hgv-class-1-widnes-54k',utm_content:'hgv-driver-referral'});
 const fallback=vercel.rewrites.findIndex(x=>x.destination==='/spa.html');
 const specific=vercel.rewrites.findIndex(x=>x.source===hgvCampaignPath&&x.destination==='/hgv-campaign-share.html');
 const generic=vercel.rewrites.findIndex(x=>x.source==='/campaign/:slug'&&x.destination==='/campaign-share.html');
 const referral=vercel.rewrites.findIndex(x=>x.source==='/r/:code'&&x.destination==='/campaign-share.html');
 assert.ok(specific>=0&&specific<generic&&generic<fallback&&referral>=0&&referral<fallback);
});
