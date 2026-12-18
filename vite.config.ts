import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Caminhos relativos: o build funciona na raiz ou em qualquer subpasta.
  base: './',
  plugins: [react()],
  // A página de amostra dos componentes só entra no build dos testes (AMOSTRA=1): não vai para o site publicado.
  build: { rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html'), ...(process.env.AMOSTRA ? { amostra: resolve(import.meta.dirname, 'amostra-ui.html') } : {}) } } },
  test: { include: ['src/**/*.test.ts'] },
});
