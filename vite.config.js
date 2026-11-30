import { defineConfig } from 'vite';

// base: './' — GitHub Pages 하위 경로(/memorial-3d/)에서도 그대로 동작
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 800 },
});
