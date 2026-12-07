import React from 'react';
import {createRoot} from 'react-dom/client';
import './base.css';
import App from './App';import {ToastProvider} from './components/Ui';
import {ErrorBoundary} from './components/ErrorBoundary';

createRoot(document.getElementById('root')!).render(<React.StrictMode><ErrorBoundary><ToastProvider><App/></ToastProvider></ErrorBoundary></React.StrictMode>);

