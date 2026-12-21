import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import './styles.css';
import {installWebFallbackIfNeeded} from './webFallback';

installWebFallbackIfNeeded();
createRoot(document.getElementById('root')!).render(<App />);
