// KVV 契约预检冒烟测试：验证 5 个预检套件在模拟服务上的行为。
// 用法：先启动 KVV_STRICT=1 npm run mock，再执行 npm run smoke:kvv

import { KVV_SUITES, kvvGate, runKvvSuites } from '../src/kvv/suites';
import type { KvvParams } from '../src/kvv/suites';
import { DEFAULT_CONFIG } from '../src/lib/storage';
import type { EndpointConfig } from '../src/types';

const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:8799/v1';

const cfg: EndpointConfig = {
  ...DEFAULT_CONFIG,
  baseUrl: BASE,
  apiKey: 'sk-mock',
  model: 'mock-model',
  timeoutMs: 60000,
  useProxy: !!process.env.SMOKE_PROXY,
  proxyUrl: process.env.SMOKE_PROXY || 'http://127.0.0.1:8787/',
};

const params: KvvParams = {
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

const ac = new AbortController();
const suites = await runKvvSuites(
  KVV_SUITES.map((s) => s.id),
  {
    cfg,
    params,
    signal: ac.signal,
    log: (m) => console.log(`    · ${m}`),
  },
);

console.log('\n=== 套件结果 ===');
for (const s of suites) {
  const c = s.counts;
  console.log(
    `${s.name}：PASS ${c.pass} / FAIL ${c.fail} / SKIP ${c.skip} / BLOCKED ${c.blocked} / INFRA ${c.infra_error}（${s.durationMs} ms）`,
  );
  for (const chk of s.checks.filter((x) => x.status === 'fail').slice(0, 6)) {
    console.log(`   ✗ ${chk.name} | 期望 ${chk.expect ?? '—'} | 实际 ${chk.got ?? '—'}`);
    console.log(`     ${chk.detail.slice(0, 200)}`);
  }
}

const gate = kvvGate(suites);
console.log(`\n准入判定：${gate.passed ? '通过' : '未通过'} —— ${gate.reason}`);
console.log(`状态统计：${JSON.stringify(gate.totals)}`);

console.log('\n=== 断言 ===');
check('5 个套件全部运行', suites.length === 5, `实际 ${suites.length}`);
check('参数约束套件有结果', (suites.find((s) => s.id === 'params')?.checks.length ?? 0) > 0);
check('工具 Schema 套件有结果', (suites.find((s) => s.id === 'tool-schema')?.checks.length ?? 0) > 0);
check('拒绝用例套件有结果', (suites.find((s) => s.id === 'toolcall-reject')?.checks.length ?? 0) > 0);
check('K3 特性套件有结果', (suites.find((s) => s.id === 'k3-features')?.checks.length ?? 0) > 0);
check('prompt token 套件有结果', (suites.find((s) => s.id === 'prompt-tokens')?.checks.length ?? 0) > 0);
check('无基础设施错误', gate.totals.infra_error === 0, `${gate.totals.infra_error} 项`);

console.log(`\n冒烟结果：通过 ${pass}，失败 ${fail}`);
if (fail > 0) process.exitCode = 1;
