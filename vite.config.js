import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: ['5173-i9z1oe723ppwks1wt0fzv.e2b.app', '.e2b.app', 'localhost'],
  },
  preview: { host: '0.0.0.0', port: 5173 },
});
