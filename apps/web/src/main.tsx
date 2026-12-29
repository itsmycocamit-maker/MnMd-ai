import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { initNativeShell } from './lib/native';
import { hydrateRuntimeConfig, isNativeApp } from './lib/runtime-config';

async function bootstrap(): Promise<void> {
  await hydrateRuntimeConfig();

  if (!isNativeApp() && 'serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    });
  }

  const rootEl = document.getElementById('root');
  if (!rootEl) {
    throw new Error('Root element #root not found.');
  }

  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

  void initNativeShell();
}

void bootstrap();
