// Static SPA entry documents need the same compiled CSS links as prerendered pages.
// Vite then recognises them instead of making route rendering depend on late CSS preloads.
export function routeStyles(manifest,entries){
 const seen=new Set(),styles=new Set();
 function visit(key){
  if(seen.has(key))return;
  seen.add(key);
  const chunk=manifest[key];
  if(!chunk)throw new Error('Missing route manifest entry: '+key);
  for(const css of chunk.css||[]){
   if(!/^assets\/[a-zA-Z0-9_.-]+\.css$/.test(css))throw new Error('Invalid compiled CSS path: '+css);
   styles.add(css);
  }
  for(const dep of chunk.imports||[])visit(dep);
 }
 for(const entry of entries)visit(entry);
 return [...styles];
}
export function withRouteStyles(html,manifest,entries){
 const styles=routeStyles(manifest,entries);
 const hints=styles.filter(file=>!html.includes('href="/'+file+'"')).map(file=>'<link rel="stylesheet" href="/'+file+'">').join('');
 return html.replace('</head>',()=>hints+'</head>');
}
export const legacyStyleEntries=['src/components/LegacyRouteStyles.tsx'];
export const campaignStyleEntries=[...legacyStyleEntries,'src/pages/CampaignLanding.tsx'];
