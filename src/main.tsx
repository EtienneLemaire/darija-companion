import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts';
import './styles/tokens.css';
import './styles/base.css';
import { App } from './app/App';
import { requestPersistentStorage } from './data';
import { initNativeShell } from './platform/native';

void requestPersistentStorage();
void initNativeShell();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
