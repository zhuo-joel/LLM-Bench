// 英文模式端到端验证：在任何被测模块加载前，把界面语言 mock 为英文，
// 再动态 import，验证 i18n 文案与功能用例题目都切到英文（且中文 key 不泄漏）。
// 运行：npm run verify:i18n

// 必须在动态 import 之前设置（i18n 在模块加载时读取语言）
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => (k === 'llm-bench-lang' ? 'en' : null),
  setItem: () => {},
  removeItem: () => {},
};

let failed = 0;
function check(label: string, ok: boolean, detail = '') {
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ` —— ${detail}` : ''}`);
  if (!ok) failed++;
}

const { t, getLang } = await import('../src/i18n/index');
const { FUNC_CASES, localizeCase, casePrompt } = await import('../src/engine/funcCases');
const { buildReport } = await import('../src/engine/runner');

check('当前语言为英文', getLang() === 'en', `getLang=${getLang()}`);
check('导航文案为英文', t('nav.perf') === 'Performance', t('nav.perf'));
check('性能套件名为英文', t('suite.baseline.name') === 'Single-concurrency baseline', t('suite.baseline.name'));
check('验收套件名为英文', t('accSuite.auth-security.name') === 'Auth & security', t('accSuite.auth-security.name'));
check('KVV 套件名为英文', t('kvvSuite.params.name') === 'Parameter constraints', t('kvvSuite.params.name'));
check('功能维度翻译', t('funcCat.推理') === 'Reasoning', t('funcCat.推理'));
check('插值正常', t('perf.requestCount', { n: 5 }) === '5 requests', t('perf.requestCount', { n: 5 }));

// 功能用例：英文模式下 name/desc/prompt 应切到英文
let withEn = 0;
const leaks: string[] = [];
for (const c of FUNC_CASES) {
  const lc = localizeCase(c);
  if (c.en) withEn++;
  if (lc.name !== c.name || lc.desc !== c.desc) {
    // 已切换为英文
    if (/[一-鿿]/.test(lc.name)) leaks.push(`${c.id}.name 仍中文`);
  } else if (!c.en) {
    leaks.push(`${c.id} 缺 en 字段`);
  }
  // prompt 题目不应含中文。豁免：translate 的待译句、long-needle 的长上下文填充材料
  // （这两者测的是翻译/检索能力，内容含中文是预期，材料语言不影响所测能力）
  const p = casePrompt(lc);
  if (c.id !== 'translate' && c.id !== 'long-needle' && /[一-鿿]/.test(p)) leaks.push(`${c.id}.prompt 含中文`);
}
check('18 个用例均有英文版', withEn === FUNC_CASES.length, `${withEn}/${FUNC_CASES.length}`);
check('用例 name/desc 切到英文且无中文泄漏', leaks.length === 0, leaks.slice(0, 5).join('；') || '无泄漏');

// 抽查几题的英文 prompt
const mt = FUNC_CASES.find((c) => c.id === 'multi-turn')!;
check('多轮用例英文 prompt', localizeCase(mt).turns![0].includes('Tuanzi'), localizeCase(mt).turns![0].slice(0, 50));
const ij = FUNC_CASES.find((c) => c.id === 'instr-json')!;
check('JSON 用例英文 prompt 期望 John', casePrompt(localizeCase(ij)).includes('John'));

console.log(failed === 0 ? '\n英文模式验证全部通过' : `\n英文模式验证失败：${failed} 项`);
process.exit(failed === 0 ? 0 : 1);
