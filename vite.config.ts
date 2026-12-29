import { defineConfig } from 'vite';
import { html as boot } from './src/boot/boot.ts';

const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

// base './' keeps the build host-neutral: Cloudflare, GitHub Pages, itch.io or a local folder server.
/** Online play while building: the server from `npx wrangler dev --port 8790 --local` answers under the same address. */
const api = { '/api': { target: 'http://localhost:8790', ws: true, changeOrigin: false } };
export default defineConfig({
  base: './',
  cacheDir: '.vite-cache', // node_modules is shared between worktrees, the cache must not be
  server: { headers: isolation, proxy: api },
  preview: { headers: isolation, proxy: api },
  // The first loading screen is part of the page itself, so it shows before any script or model arrives.
  plugins: [{ name: 'boot-screen', transformIndexHtml: { order: 'post', handler: (h) => h.replace('<!--boot-->', () => boot) } }],
  worker: { format: 'es' },
  build: { target: 'esnext', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
});
