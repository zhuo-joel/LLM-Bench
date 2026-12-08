// 验收套件冒烟：分别以 OpenAI 与 Anthropic 两种格式对接 mock，验证 rawChat 格式分支与套件判定。
// 运行：npm run smoke:acc（需先启动 npm run mock）
//
// 注意：mock 不做鉴权与参数校验，因此 auth-security（无效 Key 应 401）与
// tool-calling 的边界异常（不存在的函数名应 4xx）在 mock 下必然 FAIL，属于 mock 保真度问题，
// 此处只验证「双格式下协议无关套件可执行、协议专属套件正确跳过」。

import { runAccSuites } from '../src/acceptance/suites';
import { DEFAULT_ACC_PARAMS } from '../src/acceptance/suites';
import { DEFAULT_CONFIG } from '../src/lib/storage';
import type { EndpointConfig } from '../src/types';

const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:8799/v1';

let failures = 0;
function check(label: string, ok: boolean, extra = ''): void {
  if (!ok) failures++;
  console.log(`${ok ? '  ✓' : '  ✗'} ${label}${extra ? ` —— ${extra}` : ''}`);
}

/** 仅 Anthropic 下跳过、OpenAI 下执行的协议专属套件 */
const ANTHROPIC_SKIP_SUITES = ['structured-output', 'mid-system'];
/** 思考开关：默认未配置思考参数风格，两种格式下都应跳过 */
const ALWAYS_SKIP_SUITES = ['thinking-eos'];

async function runFormat(format: EndpointConfig['format']) {
  console.log(`\n== 格式：${format} ==`);
  const cfg: EndpointConfig = { ...DEFAULT_CONFIG, baseUrl: BASE, apiKey: 'sk-mock', model: 'mock-model', format };
  const suites = await runAccSuites(
    ['error-format', 'usage-structure', 'response-integrity', 'tool-calling', ...ANTHROPIC_SKIP_SUITES, ...ALWAYS_SKIP_SUITES],
    {
      cfg,
      params: DEFAULT_ACC_PARAMS,
      signal: new AbortController().signal,
      log: () => {},
    },
  );
  for (const s of suites) {
    const c = s.counts;
    console.log(
      `  [${s.name}] pass=${c.pass} fail=${c.fail} skip=${c.skip} manual=${c.manual} infra=${c.infra_error}`,
    );
    if (ANTHROPIC_SKIP_SUITES.includes(s.id)) {
      check(
        `${s.name} 在 ${format === 'anthropic' ? 'Anthropic 下跳过' : 'OpenAI 下执行'}`,
        format === 'anthropic'
          ? c.skip > 0 && c.pass === 0 && c.fail === 0
          : c.pass + c.fail > 0 && c.skip === 0,
      );
    } else if (ALWAYS_SKIP_SUITES.includes(s.id)) {
      check(`${s.name} 未配置思考风格时跳过（${format}）`, c.skip > 0 && c.pass === 0 && c.fail === 0);
    } else {
      // 协议无关套件：不允许出现基础设施错误；不允许整段未执行
      check(`${s.name} 无基础设施错误且实际执行`, c.infra_error === 0 && c.pass + c.fail + c.manual > 0);
    }
  }
  // 关键探测在两种格式下都应有 PASS
  const errorFmt = suites.find((s) => s.id === 'error-format');
  check(`error-format 错误体结构化探测通过（${format}）`, (errorFmt?.counts.pass ?? 0) >= 2);
  const usage = suites.find((s) => s.id === 'usage-structure');
  check(`usage-structure 结构体探测通过（${format}）`, (usage?.counts.pass ?? 0) >= 3);
}

await runFormat('openai');
await runFormat('anthropic');

if (failures > 0) {
  console.error(`\n验收冒烟失败：${failures} 项未通过`);
  process.exit(1);
}
console.log('\n验收冒烟全部通过');
