import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initPwaUpdater } from './services/pwaUpdater';
import App from './App';
import './index.css';

// Registrar Service Worker PWA con detección de nuevas versiones (solo en web)
initPwaUpdater();

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('No se encontró el elemento #root');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>
);
