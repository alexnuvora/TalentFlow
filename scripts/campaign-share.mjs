// Campaign/referral pages are deliberately noindex. Their social cards must
// be present in the initial HTML because social crawlers do not run the SPA.
const base='https://www.vorlen.co.uk';
export const campaignShareImage='/social/vorlen-referral-logo.png';
export const hgvCampaignPath='/campaign/hgv-class-1-drivers-widnes-54k';
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function campaignShareHtml(template,{hgv=false}={}){
 const title=hgv?'HGV Class 1 Drivers – Widnes | £54,000 per year | Vorlen':'Recruitment opportunities | Vorlen';
 const description=hgv?'Explore the HGV Class 1 driver recruitment campaign in Widnes and view the current opportunity.':'Explore recruitment opportunities and register your interest with Vorlen.';
 const image=base+campaignShareImage;
 const canonical=hgv?base+hgvCampaignPath:'';
 const meta=(key,value,property=false)=>'<meta '+(property?'property':'name')+'="'+key+'" content="'+escapeHtml(value)+'"/>';
 const tags=[
  meta('description',description),meta('robots','noindex,nofollow,noarchive,nosnippet'),
  meta('og:type','website',true),meta('og:site_name','Vorlen',true),meta('og:locale','en_GB',true),
  meta('og:title',title,true),meta('og:description',description,true),
  meta('og:image',image,true),meta('og:image:type','image/png',true),
  meta('og:image:width','1200',true),meta('og:image:height','630',true),meta('og:image:alt','Vorlen logo',true),
  meta('twitter:card','summary_large_image'),meta('twitter:title',title),
  meta('twitter:description',description),meta('twitter:image',image),meta('twitter:image:alt','Vorlen logo'),
  ...(canonical?[meta('og:url',canonical,true),'<link rel="canonical" href="'+escapeHtml(canonical)+'"/>']:[])
 ].join('');
 return template.replace(/<title>[\s\S]*?<\/title>/i,()=>'<title>'+escapeHtml(title)+'</title>')
  .replace(/<meta (?:name|property)="(?:description|robots|googlebot|bingbot|og:[^"]+|twitter:[^"]+)"[^>]*>/gi,'')
  .replace(/<link rel="(?:canonical|alternate)"[^>]*>/gi,'')
  .replace('</head>',()=>tags+'</head>');
}
