import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

// Registrar Service Worker PWA solo en web (en Android/iOS Capacitor sirve los assets localmente)
if (!Capacitor.isNativePlatform()) {
  registerSW({ immediate: true });
}

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('No se encontró el elemento #root');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>
);
