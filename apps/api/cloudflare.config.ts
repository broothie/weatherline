import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'weatherline-api',
    compatibilityDate: '2026-11-27',
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    entrypoint: './src/index.ts',
  },
});
