import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Caminhos relativos: o build funciona em qualquer subpasta do servidor interno.
  base: './',
  plugins: [react()],
  build: { rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html'), amostra: resolve(import.meta.dirname, 'amostra-ui.html') } } },
  test: { include: ['src/**/*.test.ts'] },
});
