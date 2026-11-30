/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// `base` = nome del repo GitHub Pages (https://<utente>.github.io/allenamento-architettura-mz/)
export default defineConfig({
  base: '/allenamento-architettura-mz/',
  plugins: [preact()],
  build: { target: 'es2022' },
  test: {
    include: ['src/**/*.test.ts', 'content/**/*.test.ts', 'scripts/**/*.test.mjs'],
    environment: 'node',
  },
});
