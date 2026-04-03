import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Standalone Kitchen Display — self-contained under `kds/src` (no imports from POS).
 *
 * When the browser cannot open the API URL directly (firewall, another device, etc.), run dev
 * with no saved backend URL in localStorage and set:
 *   KDS_BACKEND_PROXY_TARGET=http://192.168.124.43:5000
 * in `kds/.env` or `.env.local` so /api and /socket.io are proxied from this dev server.
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = (env.KDS_BACKEND_PROXY_TARGET || 'http://localhost:5000').replace(/\/$/, '');

  return {
    base: mode === 'production' ? './' : '/',
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      port: 5174,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true
        },
        '/socket.io': {
          target: proxyTarget,
          ws: true,
          changeOrigin: true
        }
      }
    }
  };
});
