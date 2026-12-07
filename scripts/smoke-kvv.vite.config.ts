import { defineConfig } from 'vite';

// 把 KVV 冒烟测试脚本打成可在 Node 中运行的 ESM 包（SSR 构建，依赖保持外部引用）
export default defineConfig({
  build: {
    ssr: 'scripts/smoke-kvv.ts',
    outDir: 'dist-smoke-kvv',
    emptyOutDir: true,
    minify: false,
  },
});
