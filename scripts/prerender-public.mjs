import {createServer} from 'vite';
import {readFile} from 'node:fs/promises';
export async function createPublicPrerenderer(){
 // Vite's dev server defaults NODE_ENV to "development" when it is unset, which makes
 // import.meta.env.DEV true during prerender. That bakes the "Preview only" notice and disabled
 // forms into the production HTML of /contact and every job page. Prerender as production.
 process.env.NODE_ENV='production';
 const server=await createServer({configFile:false,mode:'production',appType:'custom',server:{middlewareMode:true,watch:null}});
 try {
  const {renderPublicRoute}=await server.ssrLoadModule('/src/entry-public-ssr.tsx');
  const manifest=JSON.parse(await readFile(new URL('../dist/.vite/manifest.json',import.meta.url),'utf8'));
  const files={'/about':'About','/contact':'Contact','/privacy':'Privacy','/candidate-terms':'CandidateTerms','/accessibility':'Accessibility','/careers':'CareersHome'};
  function render(html,route,jobs,job){
   const page=files[route]||(route.startsWith('/careers/')?'Careers':'SeoLanding');
   const markup=renderPublicRoute(route,jobs,job);
   if(!/<h1\b/.test(markup)||!/<main\b/.test(markup))throw new Error('Missing real page content: '+route);
   const seen=new Set(),styles=new Set();
   function visit(key){if(seen.has(key))return;seen.add(key);const chunk=manifest[key];if(!chunk)throw new Error('Missing manifest entry: '+key);for(const css of chunk.css||[])styles.add(css);for(const dep of chunk.imports||[])visit(dep)}
   visit('src/components/LegacyRouteStyles.tsx');visit('src/pages/'+page+'.tsx');
   const hints=[...styles].filter(file=>!html.includes('href="/'+file+'"')).map(file=>'<link rel="stylesheet" href="/'+file+'">').join('');
   return html.replace('</head>',()=>hints+'</head>').replace('<div id="root"></div>',()=>'<div id="root" data-public-prerender="true">'+markup+'</div>');
  }
  return {render,close:()=>server.close()};
 }catch(error){await server.close();throw error}
}
