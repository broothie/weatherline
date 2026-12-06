import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  plugins: [cloudflare()],
  publicDir: command === 'build' ? '../client/dist' : false,
  server: { port: 8787, strictPort: true },
}));
