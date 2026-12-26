import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  build: {
    target: 'es2022',
    assetsInlineLimit: 2048,
    chunkSizeWarningLimit: 700,
    rollupOptions: { output: { manualChunks: id => id.includes('node_modules/three') ? 'three' : undefined } },
  },
  optimizeDeps: { entries: ['index.html'] },
  server: { open: false },
});
