import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Em desenvolvimento, /api vai para a API (porta 3333): front e back na mesma origem, sem CORS.
    proxy: { '/api': 'http://localhost:3333' },
  },
});
