import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** Standalone Kitchen Display — shares UI with `frontend/src/kds` (single source of truth). */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@pos-kds': path.resolve(__dirname, '../frontend/src/kds')
    }
  },
  server: {
    host: '0.0.0.0',
    port: 5174,
    proxy: {
      '/api': 'http://localhost:5000',
      '/socket.io': {
        target: 'http://localhost:5000',
        ws: true
      }
    }
  }
});
