import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@/theme/fonts';
import '../index.css';
import { App } from './app';

const root = document.getElementById('root');
if (!root) throw new Error('Thiếu phần tử root');

createRoot(root).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
