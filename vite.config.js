import { defineConfig } from 'vite';

export default defineConfig({
  root: 'arena',
  base: './',
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
});
