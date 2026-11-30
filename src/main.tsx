import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts';
import './styles/tokens.css';
import './styles/base.css';
import { App } from './app/App';
import { requestPersistentStorage } from './data';
import { initNativeShell } from './platform/native';
import { initPwa } from './platform/pwa';

void requestPersistentStorage();
void initNativeShell();
initPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
