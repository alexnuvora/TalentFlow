import React from 'react';
import {renderToString} from 'react-dom/server';
import {StaticRouter,Routes,Route} from 'react-router-dom';
import {ToastProvider} from './components/Ui';
import WebsitePrivacy from './components/WebsitePrivacy';
import About from './pages/About';
import Contact from './pages/Contact';
import Privacy from './pages/Privacy';
import CandidateTerms from './pages/CandidateTerms';
import Accessibility from './pages/Accessibility';
import CareersHome from './pages/CareersHome';
import {JobPage} from './pages/Careers';
import SeoLanding from './pages/SeoLanding';

export function renderPublicRoute(route:string,jobs:NonNullable<React.ComponentProps<typeof CareersHome>>['initialJobs'],job?:NonNullable<React.ComponentProps<typeof JobPage>>['initialJob']){
 const Page=({ '/about':About,'/contact':Contact,'/privacy':Privacy,'/candidate-terms':CandidateTerms,'/accessibility':Accessibility } as Record<string,React.ComponentType>)[route]||SeoLanding;
 const element=route==='/careers'?<CareersHome initialJobs={jobs}/>:route.startsWith('/careers/')?<JobPage initialJob={job}/>:<Page/>;
 return renderToString(<ToastProvider><StaticRouter location={route}><WebsitePrivacy/><Routes><Route path={route.startsWith('/careers/')?'/careers/:slug':route} element={element}/></Routes></StaticRouter></ToastProvider>);
}
