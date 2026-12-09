import { defineConfig } from 'vite';

// 把英文模式验证脚本打成可在 Node 运行的 ESM 包（SSR 构建，依赖外部引用）
export default defineConfig({
  build: {
    ssr: 'scripts/verify-i18n.ts',
    outDir: 'dist-verify-i18n',
    emptyOutDir: true,
    minify: false,
  },
});
