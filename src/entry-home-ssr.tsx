import React from 'react';
import {renderToString} from 'react-dom/server';
import {StaticRouter} from 'react-router-dom';
import {AppContent} from './AppShell';
import Landing,{type PublicJob} from './pages/Landing';
import {ToastProvider} from './components/Ui';
import {ErrorBoundary} from './components/ErrorBoundary';
export function renderHomepage(mobileHeroSrc:string,initialJobs:PublicJob[]){
 const Home=()=> <Landing mobileHeroSrc={mobileHeroSrc} initialJobs={initialJobs}/>;
 return renderToString(<React.StrictMode><ErrorBoundary><ToastProvider><StaticRouter location="/"><AppContent landing={Home}/></StaticRouter></ToastProvider></ErrorBoundary></React.StrictMode>);
}
