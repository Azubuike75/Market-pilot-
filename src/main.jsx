import { StrictMode } from 'react';
import { captureRef } from './lib/referral.js';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/index.css';
import './lib/install.js';

captureRef();
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Installable app. Skipped in local development.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}
