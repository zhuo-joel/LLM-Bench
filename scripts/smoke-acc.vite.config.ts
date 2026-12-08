import { defineConfig } from 'vite';

// 把验收冒烟脚本打成可在 Node 中运行的 ESM 包（SSR 构建，依赖保持外部引用）
export default defineConfig({
  build: {
    ssr: 'scripts/smoke-acc.ts',
    outDir: 'dist-smoke-acc',
    emptyOutDir: true,
    minify: false,
  },
});
