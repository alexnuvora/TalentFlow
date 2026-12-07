import {createServer} from 'vite';
import {readFile} from 'node:fs/promises';
export async function prerenderHome(html){
 const server=await createServer({configFile:false,appType:'custom',server:{middlewareMode:true,watch:null}});
 let markup;
 try{const {renderHomepage}=await server.ssrLoadModule('/src/entry-home-ssr.tsx');markup=renderHomepage()}
 finally{await server.close()}
 if(!markup.includes('id="home-title"')||!markup.includes('vh-footer-shell'))throw new Error('Missing rendered homepage');
 // React may emit resource hints when rendering; the document owns the responsive image hints.
 markup=markup.replace(/<link\b[^>]*rel="preload"[^>]*\/?\s*>/g,'');
 const manifest=JSON.parse(await readFile(new URL('../dist/.vite/manifest.json',import.meta.url),'utf8'));
 const seen=new Set(),styles=new Set(),scripts=new Set();
 function visit(key){if(seen.has(key))return;seen.add(key);const chunk=manifest[key];if(!chunk)throw new Error('Missing homepage manifest entry: '+key);for(const css of chunk.css||[])styles.add(css);if(chunk.file.endsWith('.js'))scripts.add(chunk.file);for(const dependency of chunk.imports||[])visit(dependency)}
 visit('src/pages/Landing.tsx');
 let hints='';
 for(const file of styles)if(!html.includes('href="/'+file+'"'))hints+='<link rel="stylesheet" crossorigin href="/'+file+'">';
 for(const file of scripts)if(!html.includes('href="/'+file+'"')&&!html.includes('src="/'+file+'"'))hints+='<link rel="modulepreload" crossorigin href="/'+file+'">';
 return html.replace('</head>',hints+'</head>').replace(/<div id="root">[\s\S]*?<\/div>(?=\s*(?:<script|<\/body>))/,()=>'<div id="root" data-home-prerender="true">'+markup+'</div>');
}
