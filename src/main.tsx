import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { demo } from './lib/demo';

// The screenshot tool's made-up data (scripts/screens.mjs). Never loaded on the phone.
if (demo) void import('./lib/demoSeed').then((m) => Object.assign(window, { rackDemo: m }));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
