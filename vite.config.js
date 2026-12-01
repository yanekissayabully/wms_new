import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Two entry points: the cinematic landing (/) and the Hub app (/hub/).
export default defineConfig({
  plugins: [
    react(),
    {
      // SPA fallback for /hub/* deep links in dev and preview.
      name: 'hub-spa-fallback',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url && /^\/hub(\/(?!.*\.\w+$).*)?$/.test(req.url.split('?')[0])) req.url = '/hub/index.html';
          next();
        });
      },
      configurePreviewServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url && /^\/hub(\/(?!.*\.\w+$).*)?$/.test(req.url.split('?')[0])) req.url = '/hub/index.html';
          next();
        });
      },
    },
  ],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        hub: resolve(import.meta.dirname, 'hub/index.html'),
      },
    },
  },
  server: { port: 5173 },
});
