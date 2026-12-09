import {existsSync,statSync} from 'node:fs';
import {resolve} from 'node:path';

// Vite's default SPA fallback treats slashless directory URLs as the homepage.
// Match the deployed site's static-first routing without changing browser URLs.
export function previewDocumentUrl(url,method,accept,root){
 if(!url||!['GET','HEAD'].includes(method||'')||!(accept||'').match(/text\/html|\*\/\*/i))return null;
 const q=url.indexOf('?'),pathname=q<0?url:url.slice(0,q),query=q<0?'':url.slice(q);
 if(!/^\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\/?$/i.test(pathname))return null;
 if(/^\/(api|assets)(\/|$)/i.test(pathname))return null;
 const relative=pathname.replace(/^\/|\/$/g,'');
 const file=resolve(root,relative,'index.html');
 if(existsSync(file)&&statSync(file).isFile())return '/'+relative+'/index.html'+query;
 // Match the explicit production campaign rewrites, preserving the address and query.
 const campaignFile=relative==='campaign/hgv-class-1-drivers-widnes-54k'?'hgv-campaign-share.html':/^(campaign|r)\/[^/]+$/.test(relative)?'campaign-share.html':null;
 if(campaignFile&&existsSync(resolve(root,campaignFile))&&statSync(resolve(root,campaignFile)).isFile())return '/'+campaignFile+query;
 const fallback=resolve(root,'spa.html');
 return existsSync(fallback)&&statSync(fallback).isFile()?'/spa.html'+query:null;
}
export function publicPreviewRouting(){
 return {name:'vorlen-public-preview-routing',configurePreviewServer(server){
  const root=resolve(server.config.root,server.config.build.outDir);
  server.middlewares.use((req,_res,next)=>{
   const target=previewDocumentUrl(req.url,req.method,req.headers.accept,root);
   if(target)req.url=target;
   next();
  });
 }};
}
