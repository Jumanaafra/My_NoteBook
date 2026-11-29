import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

/**
 * Chrome content scripts cannot be ES modules, so the extension is built in two
 * passes, each a single self-contained IIFE file:
 *   vite build --mode content     -> dist/content.js  (React UI, CSS inlined)
 *   vite build --mode background  -> dist/background.js (service worker + IndexedDB)
 *   vite build --mode export      -> dist/export.html  (print view for "Export PDF")
 * `npm run dev` (mode "preview") serves index.html, a fake ChatGPT page for UI work.
 */
const copyManifest = (): Plugin => ({
  name: 'copy-manifest',
  closeBundle() {
    copyFileSync(resolve(__dirname, 'manifest.json'), resolve(__dirname, 'dist/manifest.json'));
  },
});

export default defineConfig(({ mode }) => {
  const define = { 'process.env.NODE_ENV': JSON.stringify('production') };

  if (mode === 'background') {
    return {
      define,
      publicDir: false,
      build: {
        outDir: 'dist',
        emptyOutDir: false,
        lib: {
          entry: resolve(__dirname, 'src/background/service-worker.ts'),
          name: 'GPTNotebookBackground',
          formats: ['iife'],
          fileName: () => 'background.js',
        },
      },
      plugins: [copyManifest()],
    };
  }

  if (mode === 'content') {
    return {
      define,
      plugins: [react()],
      build: {
        outDir: 'dist',
        emptyOutDir: true,
        cssCodeSplit: false,
        lib: {
          entry: resolve(__dirname, 'src/content/content.tsx'),
          name: 'GPTNotebookContent',
          formats: ['iife'],
          fileName: () => 'content.js',
        },
      },
    };
  }

  if (mode === 'export') {
    // The "Export PDF" print view: an ordinary extension page (export.html).
    return {
      define,
      base: './',
      publicDir: false,
      plugins: [react()],
      build: {
        outDir: 'dist',
        emptyOutDir: false,
        rollupOptions: { input: resolve(__dirname, 'export.html') },
      },
    };
  }

  // Dev preview (`npm run dev`)
  return { plugins: [react()], publicDir: 'public' };
});
