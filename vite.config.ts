import { defineConfig } from 'vite';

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
  worker: { format: 'es' },
  build: { target: 'esnext', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
});
