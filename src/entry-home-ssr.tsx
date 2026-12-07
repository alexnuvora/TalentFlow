import React from 'react';
import {renderToString} from 'react-dom/server';
import {StaticRouter} from 'react-router-dom';
import {AppContent} from './App';
import Landing from './pages/Landing';
import {ToastProvider} from './components/Ui';
import {ErrorBoundary} from './components/ErrorBoundary';
export function renderHomepage(){
 return renderToString(<React.StrictMode><ErrorBoundary><ToastProvider><StaticRouter location="/"><AppContent landing={Landing}/></StaticRouter></ToastProvider></ErrorBoundary></React.StrictMode>);
}
