import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // No GitHub Pages o painel fica em /agenda-barbearia/ (o workflow passa BASE); local é a raiz.
  base: process.env.BASE ?? '/',
  server: {
    port: 5173,
    // Em desenvolvimento, /api vai para a API (porta 3333): front e back na mesma origem, sem CORS.
    proxy: { '/api': 'http://localhost:3333' },
  },
});
