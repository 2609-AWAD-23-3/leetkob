import { defineConfig, mergeConfig } from 'vite';
import config from '../vite.config.ts';

export default mergeConfig(
  config,
  defineConfig({
    plugins: [
      {
        name: 'csp-check-entry',
        transformIndexHtml: {
          order: 'pre',
          handler(html) {
            return html.replace('/src/app/main.tsx', '/tests/csp-entry.tsx');
          },
        },
      },
    ],
    build: { outDir: 'node_modules/.cache/leetkob-csp-check' },
    preview: { port: 4174, strictPort: true },
  }),
);
