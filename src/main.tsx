import React from 'react';
import {createRoot,hydrateRoot} from 'react-dom/client';
import './base.css';
import App from './AppShell';
import {ToastProvider} from './components/Ui';
import {ErrorBoundary} from './components/ErrorBoundary';
const root=document.getElementById('root')!;
function tree(Landing?:React.ComponentType){return <React.StrictMode><ErrorBoundary><ToastProvider><App landing={Landing}/></ToastProvider></ErrorBoundary></React.StrictMode>}
async function start(){
 if(root.dataset.homePrerender==='true'&&window.location.pathname==='/'){
  try{const {default:Landing}=await import('./pages/Landing');
   const mobileHeroSrc=root.querySelector('source[data-inline-mobile-hero]')?.getAttribute('srcset')||undefined;
   const initialJobs=JSON.parse(document.getElementById('home-public-jobs')?.textContent||'[]');
   const Home=()=> <Landing mobileHeroSrc={mobileHeroSrc} initialJobs={initialJobs}/>;
   hydrateRoot(root,tree(Home));return}
  catch(error){console.error('Homepage hydration setup failed',error)}
 }
 createRoot(root).render(tree());
}
void start();
