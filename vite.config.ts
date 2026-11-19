import { defineConfig } from 'vite';

/**
 * The SPA runs on 5173 and the API on 4000. Proxying /api (and /uploads) in
 * development keeps everything same-origin in the browser, which is what makes
 * the httpOnly session cookie work without any CORS or SameSite concessions.
 */
export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': { target: process.env.VITE_API_PROXY ?? 'http://127.0.0.1:4000', changeOrigin: true },
      '/uploads': { target: process.env.VITE_API_PROXY ?? 'http://127.0.0.1:4000', changeOrigin: true },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    proxy: {
      '/api': { target: process.env.VITE_API_PROXY ?? 'http://127.0.0.1:4000', changeOrigin: true },
      '/uploads': { target: process.env.VITE_API_PROXY ?? 'http://127.0.0.1:4000', changeOrigin: true },
    },
  },
  build: { outDir: 'dist', sourcemap: true },
});
