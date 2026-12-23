import assert from 'node:assert/strict';
import {readFile, stat} from 'node:fs/promises';
import {join} from 'node:path';
import {growthPages,growthSchema} from '../src/lib/growthSeo.mjs';
import {publicJobSlug} from '../src/lib/publicJobSlug.mjs';
import {routeStyles,legacyStyleEntries,campaignStyleEntries} from './route-styles.mjs';

const root = new URL('../dist/', import.meta.url);
const base = 'https://www.vorlen.co.uk';
const publicRoutes = ["/guides/indeed-linkedin-recruitment-alternatives","/guides/hiring-your-first-employee","/guides/find-employees-for-your-business","/guides/hiring-for-business-growth","/sectors/heating-engineer-recruitment","/sectors/transport-logistics-recruitment-cheshire","/guides/how-to-hire-hgv-drivers","/tools/recruitment-brief-template","/sectors/telesales-recruitment","/sectors/childrens-residential-care-recruitment","/tools/recruitment-fee-calculator","/sectors/electrical-design-engineer-recruitment",'/sectors/hgv-driver-recruitment', '/', '/about', '/our-approach', '/guides/employer-recruitment-questions', '/guides/choosing-a-recruitment-agency', '/employers', '/contact', '/careers', '/services/permanent-recruitment',
  '/services/candidate-sourcing', '/services/recruitment-for-smes', '/sectors/technology',
  '/sectors/engineering', '/sectors/office-support', '/sectors/industrial', '/sectors/finance-accounting', '/sectors/sales-business-development',
  '/locations/manchester', '/locations/greater-manchester', '/partners', '/candidates', '/privacy', '/candidate-terms', '/accessibility'];
const privateRoutes = ['/dashboard', '/login', '/client', '/review'];
const read = path => readFile(new URL(path, root), 'utf8');
const xml = await read('sitemap.xml');
const llms = await read('llms.txt');
assert.match(llms,/Candidate assessment methodology/);
assert.match(llms,/17387520/);
assert.match(llms,/linkedin.com\/company\/vorlen/);
const robots = await read('robots.txt');
assert.match(robots, /Sitemap:\s*https:\/\/www\.vorlen\.co\.uk\/sitemap\.xml/);
for (const privateRoute of privateRoutes) {
  assert.ok(!xml.includes('<loc>' + base + privateRoute), 'Private route included in sitemap: ' + privateRoute);
}
const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(match=>match[1]);
const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
assert.ok(!(vercel.redirects || []).some(item=>item.source==='/about'), 'About page must not redirect');
const legacyGuideRedirect = (vercel.redirects || []).find(item => item.source === '/guides/ai-recruitment-questions');
assert.ok(legacyGuideRedirect, 'Missing legacy guide redirect');
assert.equal(legacyGuideRedirect.destination, '/guides/choosing-a-recruitment-agency', 'Legacy guide must redirect to the renamed guide');
assert.equal(legacyGuideRedirect.permanent, true, 'Legacy guide redirect must be permanent');
assert.ok(!urls.includes(base + '/guides/ai-recruitment-questions'), 'Legacy guide URL must not appear in the sitemap');
assert.equal(urls.length, new Set(urls).size, 'Duplicate sitemap URL');
for (const route of publicRoutes) {
  const canonical = base + route;
  assert.ok(urls.includes(canonical), 'Missing sitemap URL: '+canonical);
  const html = await read(route === '/' ? 'index.html' : route.slice(1) + '/index.html');
  if(route!=='/')assert.match(html,/data-public-prerender="true"/,'Expected real React prerender: '+route);
  assert.ok(html.includes('<link rel="canonical" href="' + canonical + '"'), 'Missing canonical: ' + route);
  assert.match(html, /<h1\b[^>]*>[\s\S]+?<\/h1>/, 'Missing crawlable H1: ' + route);
  assert.equal((html.match(/property="og:url"/g) || []).length, 1, 'Expected exactly one Open Graph URL: ' + route);
  assert.ok(html.includes('property="og:url" content="' + canonical + '"'), 'Incorrect Open Graph URL: ' + route);
  const metaDescriptionTag=html.match(/<meta name="description" content="([^"]*)"/);
  assert.ok(metaDescriptionTag&&metaDescriptionTag[1].length<=155,'Meta description must be <=155 characters: '+route);
  assert.doesNotMatch(html,/<img(?![^>]*\balt=)[^>]*>/i,'Every content image must have alt text: '+route);
  const meta=html.match(/<meta name="description" content="([^"]*)"/);
  assert.ok(meta&&meta[1].length<=155,'Meta description must be <=155 characters: '+route);
  assert.doesNotMatch(html,/<img(?![^>]*\balt=)[^>]*>/i,'Every content image must have alt text: '+route);
  const socialImage=html.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert.ok(socialImage, 'Missing Open Graph image: ' + route);
  assert.ok(socialImage.startsWith(base + '/social/'), 'Expected a route-specific social card: ' + route);
  assert.ok(socialImage.endsWith('.png'), 'Social cards must use crawler-compatible PNG: ' + route);
  assert.ok(html.includes('property=\"og:image:type\" content=\"image/png\"'), 'Open Graph image MIME type must be PNG: ' + route);
  assert.equal((html.match(/id=\"seo-jsonld\"/g)||[]).length,1,'Expected one pre-rendered JSON-LD block: '+route);
  assert.ok(html.includes('name="twitter:image" content="' + socialImage + '"'), 'Twitter image must match Open Graph image: ' + route);
  await stat(new URL(socialImage.replace(base + '/', ''), root));
  assert.equal((html.match(/<h1\b/g) || []).length, 1, 'Expected exactly one H1: ' + route);
  if (route.startsWith('/sectors/')) {
    const words=(html.match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0]||'').replace(/<[^>]+>/g,' ').split(/\s+/).filter(Boolean).length;
    assert.ok(words >= 220, 'Sector page needs substantive crawlable copy (' + words + ' words): ' + route);
  }
  assert.equal((html.match(/name="twitter:title"/g) || []).length, 1, 'Expected exactly one Twitter title: ' + route);
  assert.ok(html.includes('<title>' + (route === '/' ? 'Vorlen | UK Permanent Recruitment Agency for Employers' : html.match(/<title>(.*?)<\/title>/)?.[1]) + '</title>'), 'Missing route title: ' + route);
  assert.match(html, /<main\b[^>]*>/, 'Missing crawlable main: ' + route);
  assert.ok(html.includes('application/ld+json'), 'Missing structured data: '+route);
  assert.ok(!/<meta name="robots" content="noindex/i.test(html), 'Public route noindexed: ' + route);
}
// Validate the actual compiled HTML, not just the content configuration.
const normalizeCopy=value=>String(value).replace(/<[^>]+>/g,' ').replace(/&#x27;|&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
for(const [route,page] of Object.entries(growthPages)){
 const html=await read(route.slice(1)+'/index.html');
 const main=html.match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0]||'';
 const visible=normalizeCopy(main);
 for(const section of page.sections){
  assert.ok(visible.includes(normalizeCopy(section.title)),route+' missing editorial heading');
  for(const paragraph of section.copy.split('\n\n'))assert.ok(visible.includes(normalizeCopy(paragraph)),route+' missing editorial paragraph');
 }
 for(const [q,a] of page.faq) {
  assert.ok(visible.includes(normalizeCopy(q)),route+' missing FAQ question');
  assert.ok(visible.includes(normalizeCopy(a)),route+' missing FAQ answer');
 }
 const schema=JSON.parse(html.match(/<script id="seo-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.deepEqual(schema,growthSchema(route,base),route+' structured data mismatch');
 assert.ok(main.includes('href="/contact?reason=employer"'),route+' missing employer enquiry link');
 for(const [,url] of page.sources)assert.ok(main.includes('href="'+url.replace(/&/g,'&amp;')+'"'),route+' missing source link');
 assert.ok(llms.includes(base+route),route+' missing discovery reference');
}
// Campaign previews must remain separate from indexable pages and retain the SPA bundle.
const referralLogo=await readFile(new URL('social/vorlen-referral-logo.png',root));
assert.equal(referralLogo.subarray(0,8).toString('hex'),'89504e470d0a1a0a','Referral logo must be a valid PNG');
assert.equal(referralLogo.readUInt32BE(16),1200);
assert.equal(referralLogo.readUInt32BE(20),630);
const spaShell=await read('spa.html');
const manifest=JSON.parse(await read('.vite/manifest.json'));
const legacyStyles=routeStyles(manifest,legacyStyleEntries);
const campaignStyles=routeStyles(manifest,campaignStyleEntries);
assert.ok(legacyStyles.length>0,'Expected compiled legacy styles');
async function verifyStyles(html,files){
 for(const file of files){
  assert.equal(html.split('href="/'+file+'"').length-1,1,'Expected one stylesheet link: '+file);
  assert.ok((await stat(new URL(file,root))).size>0,'Empty stylesheet '+file);
 }
}
await verifyStyles(spaShell,legacyStyles);
for(const file of ['campaign-share.html','hgv-campaign-share.html']){
 const html=await read(file);
 await verifyStyles(html,campaignStyles);
 assert.match(html,/<meta name="robots" content="noindex,nofollow,noarchive,nosnippet"/);
 assert.ok(html.includes('property="og:image" content="'+base+'/social/vorlen-referral-logo.png"'));
 assert.equal((html.match(/property="og:image"/g)||[]).length,1);
 assert.equal(html.split('</head>')[1],spaShell.split('</head>')[1],'Campaign must boot the unchanged SPA');
}
assert.ok(!urls.some(url=>/\/(campaign|r)\//.test(new URL(url).pathname)),'Campaign/referral routes must stay out of the sitemap');
const socialAssets=new Set();
for (const url of urls) {
  assert.ok(url.startsWith(base + '/'), 'External URL in sitemap: ' + url);
  const routePath = new URL(url).pathname;
  const file = routePath === '/' ? 'index.html' : routePath.slice(1) + '/index.html';
  await stat(new URL(file, root));
  const html=await read(file);
  const socialImage=html.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert.ok(socialImage, 'Missing social image on sitemap URL: ' + url);
  socialAssets.add(socialImage);
  await stat(new URL(socialImage.replace(base + '/', ''), root));
}
assert.ok(urls.includes(base + '/our-approach'), 'Missing methodology page in sitemap');
const homeHtml = await read('index.html');
assert.match(homeHtml,/data-home-prerender="true"/);
assert.match(homeHtml,/id="home-title"/);
assert.match(homeHtml,/class="vh-hero-photo"/);
const decodedHome=homeHtml.replace(/&#x27;|&#39;|&apos;/g,"'").replace(/&amp;/g,'&');
const homeAnchors=[...decodedHome.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m=>[m[1],m[2].replace(/<[^>]+>/g,'').trim()]);
const hasHomeLink=(route,label)=>homeAnchors.some(([href,text])=>href===route&&text===label);

const homeJson=JSON.parse(homeHtml.match(/<script id="seo-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
assert.ok(homeJson.some(node=>node['@type']==='FAQPage'&&node.mainEntity.length>=8),'Homepage must retain crawlable FAQ schema');
assert.ok(homeJson.some(node=>node['@type']==='Service'&&node.serviceType==='Permanent recruitment'),'Homepage must retain recruitment Service schema');
const homeOrg=homeJson.find(node=>Array.isArray(node['@type'])&&node['@type'].includes('EmploymentAgency'));
assert.equal(homeOrg.address.postalCode,'M12 6AE');
assert.ok(homeOrg.sameAs.some(url=>url.includes('company/17387520')));
assert.match(homeHtml,/How much does permanent recruitment cost\?/);
assert.match(homeHtml,/15% of the agreed first-year salary/);
for (const [route,label] of [
  ['/guides/employer-recruitment-questions','Recruitment fees and employer FAQs'],
  ['/sectors/engineering','Engineering recruitment'],
  ['/sectors/office-support','Office support recruitment'],
  ['/sectors/industrial','Industrial recruitment'],
  ['/sectors/technology','Technology recruitment'],
  ['/sectors/finance-accounting','Finance and accounting recruitment'],
  ['/sectors/sales-business-development','Sales recruitment'],
  ['/locations/manchester','Recruitment in Manchester'],
  ['/locations/greater-manchester','Recruitment across Greater Manchester']
]) {
  assert.ok(hasHomeLink(route,label), 'Homepage must link directly to '+route);
}
for(const [route,role,search] of [['office-support','executive assistants','office'],['industrial','warehouse operatives','industrial']]){
 const html=await read('sectors/'+route+'/index.html');
 const schema=JSON.parse(html.match(/<script id="seo-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.ok(schema.some(node=>node['@type']==='Service'));
 assert.ok(schema.some(node=>node['@type']==='FAQPage'&&node.mainEntity.length>=4));
 assert.ok(schema.some(node=>node['@type']==='BreadcrumbList'));
 assert.ok(html.toLowerCase().includes(role));
 assert.ok(html.includes('/contact?reason=employer'));
 assert.ok(html.includes('/careers?q='+search+'#opportunities'));
 assert.ok(llms.includes('/sectors/'+route));
}
const feeHtml=await read('tools/recruitment-fee-calculator/index.html');
assert.match(feeHtml,/£40,000 salary at 15% gives a £6,000 placement fee/);
assert.match(feeHtml,/£2,000 before any applicable VAT/);
assert.ok(hasHomeLink("/tools/recruitment-fee-calculator","Recruitment fee calculator"));
const electricalHtml=await read('sectors/electrical-design-engineer-recruitment/index.html');
assert.match(electricalHtml,/EPLAN/);
assert.match(electricalHtml,/technical interviews/);
const telesalesHtml=await read('sectors/telesales-recruitment/index.html');
assert.match(telesalesHtml,/appointment setter/i);
assert.match(telesalesHtml,/commission/i);
const residentialHtml=await read('sectors/childrens-residential-care-recruitment/index.html');
assert.match(residentialHtml,/Schedule 2/);
assert.ok(residentialHtml.includes('https://www.gov.uk/guidance/childrens-homes-recruiting-staff'));
assert.match(residentialHtml,/registered provider remains responsible/);
assert.ok(hasHomeLink("/sectors/telesales-recruitment","Telesales recruitment"));
assert.ok(hasHomeLink("/sectors/childrens-residential-care-recruitment","Children's residential care recruitment"));
const hgvGuideHtml=await read('guides/how-to-hire-hgv-drivers/index.html');
assert.match(hgvGuideHtml,/operator remains responsible/i);
assert.ok(hgvGuideHtml.includes('https://www.gov.uk/being-a-goods-vehicle-operator/employing-or-using-drivers'));
const briefHtml=await read('tools/recruitment-brief-template/index.html');
assert.match(briefHtml,/essential skills/i);
assert.match(briefHtml,/does not submit your entries/i);
assert.ok(hasHomeLink("/guides/how-to-hire-hgv-drivers","How to hire HGV drivers"));
assert.ok(hasHomeLink("/tools/recruitment-brief-template","Recruitment brief template"));
const transportHtml=await read('sectors/transport-logistics-recruitment-cheshire/index.html');
assert.match(transportHtml,/fleet coordinator/i);
assert.match(transportHtml,/Warrington, Widnes/i);
assert.ok(hasHomeLink("/sectors/transport-logistics-recruitment-cheshire","Transport and logistics recruitment in Cheshire"));
const driverHtml=await read('sectors/hgv-driver-recruitment/index.html');
assert.match(driverHtml,/Class 1 and Class 2/);
assert.match(driverHtml,/15%/);
assert.match(driverHtml,/temporary shift cover/);
assert.ok(hasHomeLink("/sectors/hgv-driver-recruitment","HGV driver recruitment"),'Homepage must link to permanent HGV recruitment');
const serviceHtml = await read('services/permanent-recruitment/index.html');
const articleHtml = await read('guides/choosing-a-recruitment-agency/index.html');
const employerGuideHtml=await read('guides/employer-recruitment-questions/index.html');
assert.match(employerGuideHtml,/<summary>How much does a recruitment agency charge in the UK\?[\s\S]*?<\/summary>/,'Employer guide must expose specific fee FAQs in crawlable HTML');
assert.match(employerGuideHtml,/<summary>What should I include in a recruitment brief\?[\s\S]*?<\/summary>/,'Employer guide must expose vacancy-brief FAQs');
assert.match(homeHtml, /"@type":\["Organization","EmploymentAgency"\]/, 'Homepage must describe the agency entity');
assert.match(serviceHtml, /"@type":"Service"/, 'Permanent recruitment page must expose Service schema');
assert.match(articleHtml, /"@type":"Article"/, 'Recruitment guide must expose Article schema');
const methodologyHtml = await read('our-approach/index.html');
assert.match(methodologyHtml, /automated score/, 'Methodology page must explain human decision-making');
assert.match(methodologyHtml, /protected characteristics/, 'Methodology page must explain fair, job-related assessment');
assert.match(methodologyHtml, /lawful basis/, 'Methodology page must explain candidate information sharing');
for (const url of urls.filter(x=>x.includes('/careers/'))) {
  const jobHtml = await read(new URL(url).pathname.slice(1) + '/index.html');
  if (jobHtml.includes('"@type":"JobPosting"')) {
    assert.match(jobHtml, /"hiringOrganization"/, 'JobPosting must identify the hiring organization: ' + url);
    assert.match(jobHtml, /"datePosted"/, 'JobPosting must include its publication date: ' + url);
    assert.match(jobHtml, /"directApply":true/, 'JobPosting must expose the direct application route: ' + url);
    const jsonMatch=jobHtml.match(/<script id="seo-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(jsonMatch, 'JobPosting must be available before JavaScript: '+url);
    const nodes=JSON.parse(jsonMatch[1]);
    const jobSchema=(Array.isArray(nodes)?nodes:[nodes]).find(node=>node['@type']==='JobPosting');
    assert.ok(jobSchema, 'JobPosting JSON-LD could not be parsed: '+url);
    const places=Array.isArray(jobSchema.jobLocation)?jobSchema.jobLocation:jobSchema.jobLocation?[jobSchema.jobLocation]:[];
    for(const place of places){
      assert.equal(place.address.addressCountry,'GB','UK vacancy must retain its country: '+url);
      assert.ok(!('streetAddress' in place.address)&&!('postalCode' in place.address),'JobPosting must not disclose confidential premises: '+url);
    }
    if(/-rochdale-/.test(url))assert.equal(places[0]?.address?.addressRegion,'Greater Manchester');
    if(/-widnes-cheshire-/.test(url))assert.equal(places[0]?.address?.addressRegion,'Cheshire');
    if(/-brierfield-lancashire-/.test(url))assert.equal(places[0]?.address?.addressRegion,'Lancashire');
    if(/-peterlee-county-durham-/.test(url))assert.equal(places[0]?.address?.addressRegion,'County Durham');
    if(/dual-fuel-heating-engineer-ashp-gas-safe-north-west-yorkshire/.test(url))assert.deepEqual(places.map(p=>p.address.addressRegion),['North West England','Yorkshire']);

    assert.match(jobHtml, /"hiringOrganization":\{"@type":"Organization","name":"confidential"\}/, 'JobPosting must use the documented confidential employer value: ' + url);
    assert.doesNotMatch(url,/(alliant|buzz-media|ame-services)/i,'Public vacancy URL must not disclose client names: '+url);
    assert.doesNotMatch(jobHtml, /"hiringOrganization"[^}]*"name":"VORLEN LTD"/, 'Vorlen must not be presented as the employer: ' + url);
  } else {
    assert.match(jobHtml, /"@type":"WebPage"/, 'Register-interest pages must not be labelled as live JobPosting: ' + url);
  }
}

await stat(new URL('llms.txt', root));
assert.equal(socialAssets.size, urls.length, 'Every sitemap page must have its own social card'); 
console.log('SEO production safety checks passed for ' + publicRoutes.length + ' critical routes, ' + urls.length + ' sitemap URLs and ' + socialAssets.size + ' unique social cards');
