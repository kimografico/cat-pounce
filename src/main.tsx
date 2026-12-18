import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './tv/App';

const root = document.getElementById('root');
if (!root) {
  throw new Error('No se encontró el elemento raíz');
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
