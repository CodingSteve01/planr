import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import emberTokensOnly from './scripts/ember-tokens-only.mjs';

export default defineConfig({
  plugins: [react()],
  base: '/planr/',
  // Ember's tokens come in whole; only the ones planr aliases are kept.
  css: { postcss: { plugins: [emberTokensOnly()] } },
  define: {
    // @turbodocx/html-to-docx (esm build) references `global` at runtime to
    // detect Buffer/Blob support. Map it to `globalThis` so Vite's browser
    // bundle doesn't throw "global is not defined".
    global: 'globalThis',
  },
});
