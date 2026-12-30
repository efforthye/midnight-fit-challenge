import { defineConfig } from 'vite';
import wasm from 'vite-plugin-wasm';

export default defineConfig({
  // relative paths so the build works under any sub path (GitHub Pages)
  base: './',
  plugins: [wasm()],
  worker: { format: 'es', plugins: () => [wasm()] },
  build: { target: 'esnext', chunkSizeWarningLimit: 1200 },
  optimizeDeps: {
    // pre-bundling breaks the start-up order of these WebAssembly packages
    exclude: ['@midnightntwrk/ledger-v9', '@midnightntwrk/onchain-runtime-v4', '@mediapipe/tasks-vision'],
  },
});
