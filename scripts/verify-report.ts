// 报告渲染验证：跑真实 KVV 预检 → buildReport → 导出 HTML/Markdown，检查 KVV 区块。
// 用法：先启动 KVV_STRICT=1 npm run mock，再执行 npm run verify:report

import { writeFileSync } from 'node:fs';
import { KVV_SUITES, runKvvSuites } from '../src/kvv/suites';
import type { KvvParams } from '../src/kvv/suites';
import { DEFAULT_CONFIG, DEFAULT_PERF_PARAMS, DEFAULT_FUNC_PARAMS } from '../src/lib/storage';
import type { EndpointConfig } from '../src/types';
import { buildReport } from '../src/engine/runner';
import { toHtml, toMarkdown } from '../src/lib/exportReport';

const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:8799/v1';

const cfg: EndpointConfig = {
  ...DEFAULT_CONFIG,
  baseUrl: BASE,
  apiKey: 'sk-mock',
  model: 'mock-model',
  timeoutMs: 60000,
  useProxy: false,
};

const kvvParams: KvvParams = {
  thinkMode: 'kimi',
  tokenParam: 'max_tokens',
  enableThinkingEffort: true,
  schemaThinking: false,
  schemaMaxCases: 6,
  schemaBothModes: true,
  schemaMaxTokens: 1024,
  tokenMaxCases: 4,
  tokenIncludeVision: false,
  featuresNegative: true,
};

const started = Date.now();
const ac = new AbortController();
const kvvSuites = await runKvvSuites(
  KVV_SUITES.map((s) => s.id),
  { cfg, params: kvvParams, signal: ac.signal, log: () => {} },
);

const report = buildReport({
  cfg,
  perfParams: DEFAULT_PERF_PARAMS,
  funcParams: DEFAULT_FUNC_PARAMS,
  suites: [],
  funcResults: [],
  kvvParams,
  kvvSuites,
  durationMs: Date.now() - started,
});

const html = toHtml(report);
const md = toMarkdown(report);

writeFileSync('示例评测报告-KVV预检.html', html, 'utf8');
writeFileSync('示例评测报告-KVV预检.md', md, 'utf8');

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail?: string): void {
  if (ok) {
    pass++;
    console.log(`  ✓ ${name}${detail ? ` —— ${detail}` : ''}`);
  } else {
    fail++;
    console.log(`  ✗ ${name}${detail ? ` —— ${detail}` : ''}`);
  }
}

console.log('=== 报告渲染校验 ===');
check('report.kvv 已写入', !!report.kvv && report.kvv.suites.length === 5);
check('HTML 含 KVV 章节标题', /KVV/.test(html), `长度 ${html.length}`);
check('HTML 含准入判定', /准入/.test(html));
check('HTML 含官方基线对照', /OCRBench|MMMU|BEAM|DeepSWE/.test(html));
check('Markdown 含 KVV 章节', /KVV/.test(md), `长度 ${md.length}`);
check('findings 含 KVV 结论', report.findings.some((f) => /KVV/.test(f.title + f.detail)));
check('HTML 无未闭合 script', (html.match(/<script/g) ?? []).length === 0);

const counts = kvvSuites.map((s) => s.counts);
const total = counts.reduce(
  (a, c) => ({
    pass: a.pass + c.pass,
    fail: a.fail + c.fail,
    skip: a.skip + c.skip,
    blocked: a.blocked + c.blocked,
    infra_error: a.infra_error + c.infra_error,
  }),
  { pass: 0, fail: 0, skip: 0, blocked: 0, infra_error: 0 },
);
console.log('\n状态统计：' + JSON.stringify(total));
console.log(`\n验证结果：通过 ${pass}，失败 ${fail}`);
process.exit(fail ? 1 : 0);
