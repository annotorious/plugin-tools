import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';

export default defineConfig({
  plugins: [solid()],
  server: {
    open: '/playground/index.html'
  },
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: 'index',
      cssFileName: 'index'
    },
    rollupOptions: {
      // Components must use the same copy of Solid as the annotator!
      external: [
        '@annotorious/core',
        '@annotorious/core-image',
        /^solid-js/,
        /^@solidjs\//
      ]
    },
    sourcemap: true
  }
});
