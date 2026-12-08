import {BrowserRouter,Routes,Route,useLocation} from 'react-router-dom';
import {lazy,Suspense,useEffect,type ComponentType} from 'react';
import WebsitePrivacy from './components/WebsitePrivacy';
import {recordPublicVisit} from './lib/publicAttribution.mjs';

const Landing=lazy(()=>import('./pages/Landing'));
const AppRoutes=lazy(()=>import('./App'));
function PublicVisitAttribution(){
 const {pathname,search}=useLocation();
 useEffect(()=>{recordPublicVisit(pathname,search,document.referrer,window.location.origin)},[pathname,search]);
 return null;
}
export function AppContent({landing:Home=Landing}:{landing?:ComponentType}={}){
 const {pathname}=useLocation();
 // Public home visitors do not need the private workspace route definitions.
 // The router, consent state and attribution remain mounted across navigation.
 return <><PublicVisitAttribution/><WebsitePrivacy/><Suspense fallback={<div className="auth"><div className="loading">Loading…</div></div>}>{pathname==='/'?<Routes><Route path="/" element={<Home/>}/></Routes>:<AppRoutes landing={Home}/>}</Suspense></>;
}
export default function App({landing}:{landing?:ComponentType}){
 return <BrowserRouter><AppContent landing={landing}/></BrowserRouter>;
}
