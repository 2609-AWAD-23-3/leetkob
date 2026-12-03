import { createRoot } from 'react-dom/client';
import { lazy } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { App } from '@/app/app';
import '@/theme/fonts';
import '../src/index.css';

const UIPreview = lazy(() => import('@/features/ui-preview/ui-preview'));

document.documentElement.dataset.cspViolations = '0';
document.addEventListener('securitypolicyviolation', () => {
  const root = document.documentElement;
  root.dataset.cspViolations = String(Number(root.dataset.cspViolations) + 1);
});

const root = document.getElementById('root');
if (!root) throw new Error('Thiếu phần tử root');
createRoot(root).render(
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <App preview={<UIPreview />} />
  </BrowserRouter>,
);
