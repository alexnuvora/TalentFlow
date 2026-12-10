import {createServer} from 'vite';
import {readFile} from 'node:fs/promises';
export async function prerenderHome(html,jobs=[]){
 const server=await createServer({configFile:false,appType:'custom',server:{middlewareMode:true,watch:null}});
 // Embed the same already-compressed mobile photograph to remove a network round trip.
 // Desktop retains its responsive external image; the mobile bytes add to the HTML budget.
 const mobileImage=await readFile(new URL('../dist/images/home-optimized/hero-960.webp',import.meta.url));
 if(mobileImage.length>24000||mobileImage.toString('ascii',8,12)!=='WEBP')throw new Error('Unexpected mobile hero asset');
 const mobileHeroSrc='data:image/webp;base64,'+mobileImage.toString('base64');
 let markup;
 try{const {renderHomepage}=await server.ssrLoadModule('/src/entry-home-ssr.tsx');markup=renderHomepage(mobileHeroSrc,jobs)}
 finally{await server.close()}
 if(!markup.includes('id="home-title"')||!markup.includes('vh-footer-shell'))throw new Error('Missing rendered homepage');
 // React may emit resource hints when rendering; the document owns the responsive image hints.
 markup=markup.replace(/<link\b[^>]*rel="preload"[^>]*\/?\s*>/g,'');
 const manifest=JSON.parse(await readFile(new URL('../dist/.vite/manifest.json',import.meta.url),'utf8'));
 const seen=new Set(),styles=new Set(),scripts=new Set();
 function visit(key){if(seen.has(key))return;seen.add(key);const chunk=manifest[key];if(!chunk)throw new Error('Missing homepage manifest entry: '+key);for(const css of chunk.css||[])styles.add(css);if(chunk.file.endsWith('.js'))scripts.add(chunk.file);for(const dependency of chunk.imports||[])visit(dependency)}
 visit('src/pages/Landing.tsx');
 // Preserve the original stylesheet order. Inline only the compiled home dependency CSS
 // so the first paint does not need another network round trip. Vite can still load
 // its normal hashed CSS when a route is imported; no workspace styles are inlined.
 const existing=[];
 html=html.replace(/<link\b[^>]*rel="stylesheet"[^>]*href="\/([^"]+\.css)"[^>]*>/g,(tag,file)=>{existing.push(file);return ''});
 const homeStyles=[...new Set([...existing,...styles])];
 let css='';
 for(const file of homeStyles){
  const content=await readFile(new URL('../dist/'+file,import.meta.url),'utf8');
  if(/<\/style/i.test(content))throw new Error('Unexpected closing style tag in compiled CSS');
  // Built Vite CSS may contain relative asset URLs. Resolve them against the original
  // stylesheet location before embedding in the document.
  css+=content.replace(/url\(\s*(["']?)(?!["']|\/|data:|https?:|#)([^)"']+)\1\s*\)/g,(_,quote,value)=>'url("'+new URL(value.trim(),'https://www.vorlen.co.uk/'+file).pathname+'")')+'\n';
 }
 // The mobile image is in the HTML itself; never also preload the external mobile fallback.
 html=html.replace(/<link\b[^>]*rel="preload"[^>]*media="\(max-width: 850px\)"[^>]*>/g,'');
 // Let the desktop hero start before script fetches. The actual application module
 // and its dynamic imports still execute normally, without eager parallel chunk hints.
 const preload=html.match(/<link\b[^>]*rel="preload"[^>]*as="image"[^>]*>/g)||[];
 for(const tag of preload)html=html.replace(tag,'');
 html=html.replace(/(<meta name="viewport"[^>]*>)/,'$1'+preload.join(''));
 html=html.replace(/<link\b[^>]*rel="modulepreload"[^>]*>/g,'');
 const modules=[];
 html=html.replace(/<script\b[^>]*type="module"[^>]*src="[^"]+"[^>]*><\/script>/g,tag=>{modules.push(tag.replace('<script ','<script fetchpriority="low" '));return ''});
 if(modules.length!==1)throw new Error('Unexpected homepage entry script count');
 const hints='<style data-home-critical-css="true">'+css+'</style>';
 html=html.replace('</body>',modules.join('')+'</body>');
 const seed='<script id="home-public-jobs" type="application/json">'+JSON.stringify(jobs).replace(/</g,'\\u003c')+'</script>';
 return html.replace('</head>',()=>hints+seed+'</head>').replace(/<div id="root">[\s\S]*?<\/div>(?=\s*(?:<script|<\/body>))/,()=>'<div id="root" data-home-prerender="true">'+markup+'</div>');
}
