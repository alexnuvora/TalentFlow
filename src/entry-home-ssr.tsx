import React from 'react';
import {renderToString} from 'react-dom/server';
import {StaticRouter} from 'react-router-dom';
import {AppContent} from './App';
import Landing from './pages/Landing';
import {ToastProvider} from './components/Ui';
import {ErrorBoundary} from './components/ErrorBoundary';
export function renderHomepage(mobileHeroSrc:string){
 const Home=()=> <Landing mobileHeroSrc={mobileHeroSrc}/>;
 return renderToString(<React.StrictMode><ErrorBoundary><ToastProvider><StaticRouter location="/"><AppContent landing={Home}/></StaticRouter></ToastProvider></ErrorBoundary></React.StrictMode>);
}
