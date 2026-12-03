import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const api = Object.fromEntries(
  [
    '/auth',
    '/labs',
    '/classes',
    '/submissions',
    '/review-items',
    '/version',
    '/admin',
  ].map((prefix) => [`^${prefix}(?:/|\\?|$)`, 'http://127.0.0.1:3000']),
);

export default defineConfig({
  base: '/app/',
  envDir: false,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'react-style-singleton': fileURLToPath(
        new URL('./src/lib/csp-style-singleton.ts', import.meta.url),
      ),
    },
  },
  build: { assetsInlineLimit: 0 },
  server: { proxy: api },
  preview: {
    proxy: api,
    headers: { 'Content-Security-Policy': "default-src 'self'" },
  },
  test: { environment: 'jsdom', setupFiles: ['./tests/setup.ts'] },
});
