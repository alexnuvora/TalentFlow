import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {previewDocumentUrl} from '../scripts/preview-routing.mjs';

test('compiled preview serves public directory indexes before the noindex SPA fallback',()=>{
 const root=mkdtempSync(join(tmpdir(),'vorlen-preview-'));
 try{
  for(const route of ['contact','sectors/office-support','careers/test-vacancy']){
   mkdirSync(join(root,route),{recursive:true});writeFileSync(join(root,route,'index.html'),route);
  }
  writeFileSync(join(root,'spa.html'),'private shell');
  writeFileSync(join(root,'campaign-share.html'),'campaign shell');
  writeFileSync(join(root,'hgv-campaign-share.html'),'HGV campaign shell');
  const route=(url,method='GET',accept='text/html')=>previewDocumentUrl(url,method,accept,root);
  assert.equal(route('/contact'),'/contact/index.html');
  assert.equal(route('/contact/'),'/contact/index.html');
  assert.equal(route('/contact?reason=partner'),'/contact/index.html?reason=partner');
  assert.equal(route('/sectors/office-support','HEAD'),'/sectors/office-support/index.html');
  assert.equal(route('/careers/test-vacancy'),'/careers/test-vacancy/index.html');
  assert.equal(route('/login?next=%2Fdashboard'),'/spa.html?next=%2Fdashboard');
  assert.equal(route('/careers/closed-vacancy'),'/spa.html');
  assert.equal(route('/campaign/hgv-class-1-drivers-widnes-54k?link=hgv'),'/hgv-campaign-share.html?link=hgv');
  assert.equal(route('/campaign/another'),'/campaign-share.html');
  assert.equal(route('/r/abcdefghijklmnopqrstuv'),'/campaign-share.html');
  for(const url of ['/','/api/site-analytics','/assets/file','/images/photo.webp','/sitemap.xml','/../secret','/%2e%2e/secret','//other.example'])assert.equal(route(url),null,url);
  assert.equal(route('/contact','POST'),null);
  assert.equal(route('/contact','GET','application/json'),null);
 }finally{rmSync(root,{recursive:true,force:true})}
});
