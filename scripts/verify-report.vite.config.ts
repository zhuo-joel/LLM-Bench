import { defineConfig } from 'vite';

// 报告渲染验证脚本：SSR 构建，依赖保持外部引用
export default defineConfig({
  build: {
    ssr: 'scripts/verify-report.ts',
    outDir: 'dist-verify-report',
    emptyOutDir: true,
    minify: false,
  },
});
