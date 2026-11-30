import { defineConfig } from 'vite';

// base: './' — GitHub Pages 하위 경로(/memorial-3d/)에서도 그대로 동작
export default defineConfig({
  base: './',
  server: { fs: { strict: false } }, // tools/convert.html 이 로컬 원본 폴더를 읽도록 (개발용)
  build: {
    chunkSizeWarningLimit: 800,
    // 조문 화면(index.html) + 개설 화면(create.html) 두 페이지
    rollupOptions: { input: { main: 'index.html', create: 'create.html' } },
  },
});
