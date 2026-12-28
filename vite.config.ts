import { defineConfig } from 'vite';
import { html as boot } from './src/boot/boot.ts';

const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

// base './' keeps the build host-neutral: Cloudflare, GitHub Pages, itch.io or a local folder server.
export default defineConfig({
  base: './',
  cacheDir: '.vite-cache', // node_modules is shared between worktrees, the cache must not be
  server: { headers: isolation },
  preview: { headers: isolation },
  // The first loading screen is part of the page itself, so it shows before any script or model arrives.
  plugins: [{ name: 'boot-screen', transformIndexHtml: { order: 'post', handler: (h) => h.replace('<!--boot-->', () => boot) } }],
  worker: { format: 'es' },
  build: { target: 'esnext', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
});
