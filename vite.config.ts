/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { pwaServiceWorkerPlugin } from './scripts/pwa-sw-plugin.mjs';

// `base` = nome del repo GitHub Pages (https://am3b4.github.io/Architettura_Allenamento_M-Z/)
export default defineConfig({
  base: '/Architettura_Allenamento_M-Z/',
  plugins: [preact(), pwaServiceWorkerPlugin()],
  build: { target: 'es2022' },
  test: {
    include: ['src/**/*.test.ts', 'content/**/*.test.ts', 'scripts/**/*.test.mjs'],
    environment: 'node',
    // I test di proprietà (minimize, ieee754) durano secondi: margine per macchine cariche.
    testTimeout: 20000,
  },
});
