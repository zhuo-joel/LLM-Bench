// 冒烟测试：在 Node 中直接驱动评测引擎，对着本地模拟 LLM 服务跑通全流程。
// 运行：npm run smoke  （需要先启动 npm run mock）

import { writeFileSync } from 'node:fs';
import { FUNC_CASES } from '../src/engine/funcCases';
import { PERF_SUITES } from '../src/engine/perfSuites';
import { buildReport, runFuncCases, runPerfSuites } from '../src/engine/runner';
import { chat, listModels } from '../src/lib/client';
import { toHtml, toMarkdown } from '../src/lib/exportReport';
import { DEFAULT_CONFIG, DEFAULT_PERF_PARAMS } from '../src/lib/storage';
import type { EndpointConfig, PerfParams } from '../src/types';

const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:8799/v1';

const cfg: EndpointConfig = {
  ...DEFAULT_CONFIG,
  baseUrl: BASE,
  apiKey: 'sk-mock-key',
  model: 'mock-model',
  stream: true,
  timeoutMs: 30000,
};

const params: PerfParams = {
  ...DEFAULT_PERF_PARAMS,
  warmup: true,
  baselineCount: 3,
  concurrencyLevels: [1, 2, 4],
  requestsPerLevel: 4,
  longOutputTokens: 256,
  longOutputCount: 1,
  contextLengths: [2000, 6000],
  stabilityRequests: 8,
  stabilityConcurrency: 2,
  capacityProfiles: ['short', 'long-input'],
  capacityLevels: [1, 2],
  capacityRequestsPerLevel: 3,
  capacitySlaMs: 15000,
  capacityMinSuccess: 95,
  probeStart: 4000,
  probeMax: 64000,
  probeBisect: 2,
  longTaskInputs: [4000, 8000],
  longTaskOutputs: [1024],
  // 冒烟用小阶梯验证探测逻辑即可，避免超长上下文拖慢自测
  ctxProbeLengths: [2000, 4000],
  ctxProbeStartConcurrency: 1,
  ctxProbeMaxConcurrency: 2,
  ctxProbeRequestsPerLevel: 2,
  ctxProbeSlaMs: 15000,
  ctxProbeMinSuccess: 95,
  // QPS 定额压测用小参数验证双场景调度，避免长耗时
  qpsTarget: 4,
  qpsInputTokens: 1000,
  qpsOutputTokens: 64,
  qpsWarmupSec: 2,
  qpsDurationSec: 3,
  qpsNoCacheDurationSec: 2,
  qpsMaxInFlight: 50,
  qpsStandardTpm: 0,
  qpsVideoPct: 0,
};

let failures = 0;
function check(label: string, ok: boolean, extra = ''): void {
  if (!ok) failures++;
  console.log(`${ok ? '  ✓' : '  ✗'} ${label}${extra ? ` —— ${extra}` : ''}`);
}

async function main() {
  console.log('1) 连接与模型列表');
  const models = await listModels(cfg);
  check('获取模型列表', models.ok && models.models.includes('mock-model'), models.error ?? models.models.join(','));
  const ping = await chat(cfg, {
    messages: [{ role: 'user', content: '请只回复 OK' }],
    maxTokens: 16,
    stream: false,
  });
  check('非流式对话', ping.ok && ping.content.includes('OK'), ping.error ?? ping.content);

  const bad = await chat({ ...cfg, baseUrl: 'http://127.0.0.1:1/v1' }, {
    messages: [{ role: 'user', content: 'hi' }],
  });
  check('错误地址返回可读错误', !bad.ok && !!bad.error, bad.error);

  if (process.env.SMOKE_PROXY) {
    const viaProxy = await chat(
      { ...cfg, useProxy: true, proxyUrl: process.env.SMOKE_PROXY },
      { messages: [{ role: 'user', content: '请只回复 OK' }], maxTokens: 16, stream: false },
    );
    check('经本地代理请求', viaProxy.ok && viaProxy.content.includes('OK'), viaProxy.error ?? viaProxy.content);
  }

  console.log('\n2) 性能套件');
  const signal = new AbortController().signal;
  const suites = await runPerfSuites(
    PERF_SUITES.map((s) => s.id),
    {
      cfg,
      params,
      signal,
      record: () => {},
      log: () => {},
    },
  );
  for (const s of suites) {
    // 上下文探测会故意触发超窗失败，成功率不满 100% 属于预期
    const expectAllOk = s.id !== 'context-probe';
    check(
      `${s.name}：${s.records.length} 请求，成功率 ${s.total.successRate.toFixed(0)}%，TTFT P50 ${Math.round(
        s.ttft.p50,
      )} ms，吞吐 ${s.tps.mean.toFixed(1)} tok/s`,
      s.records.length > 0 && (!expectAllOk || s.total.successRate === 100) && s.total.ok > 0,
    );
  }
  const baseSuite = suites.find((s) => s.id === 'baseline');
  check(
    'ITL（token 间延迟）统计',
    !!baseSuite && baseSuite.itl.ok > 0 && baseSuite.itl.p50 > 0,
    baseSuite ? `P50 ${baseSuite.itl.p50.toFixed(1)} ms · P95 ${baseSuite.itl.p95.toFixed(1)} ms · 样本 ${baseSuite.itl.ok}` : '无 baseline',
  );
  check(
    'SLO 达标率（goodput）统计',
    !!baseSuite?.slo && baseSuite.slo.total > 0 && baseSuite.slo.rate >= 0 && baseSuite.slo.rate <= 100,
    baseSuite?.slo
      ? `${baseSuite.slo.meet}/${baseSuite.slo.total} 达标（${baseSuite.slo.rate.toFixed(0)}%），TTFT≤${baseSuite.slo.ttftMs}ms / ITL≤${baseSuite.slo.itlMs}ms`
      : '无 slo',
  );
  const conc = suites.find((s) => s.id === 'concurrency');
  check('并发压测生成表格与序列', !!conc?.table && (conc?.series?.length ?? 0) >= 2);
  const capSuite = suites.find((s) => s.id === 'capacity');
  check(
    '容量套件输出比例汇总与 RPM/TPM',
    !!capSuite?.capacity &&
      capSuite.capacity.profiles.length === 2 &&
      capSuite.capacity.peakTpm > 0 &&
      capSuite.capacity.peakRpm > 0 &&
      (capSuite.tables?.length ?? 0) === 1,
    capSuite?.capacity
      ? capSuite.capacity.profiles
          .map((p) => `${p.name} 并发${p.maxOkConcurrency} RPM ${p.atRpm.toFixed(0)} TPM ${p.atTpm.toFixed(0)}`)
          .join('；')
      : '无',
  );
  const ctxSuite = suites.find((s) => s.id === 'long-context');
  check(
    '长上下文埋点信息命中',
    !!ctxSuite?.table && ctxSuite.table.rows.every((r) => r[4] === '命中'),
    ctxSuite?.table?.rows.map((r) => r[4]).join(','),
  );
  const probe = suites.find((s) => s.id === 'context-probe');
  check(
    '上下文探测得到上限与声明值',
    !!probe?.probe && probe.probe.maxOkTokens > 0 && probe.probe.firstFailTarget !== null,
    probe?.probe
      ? `最大可用 ${probe.probe.maxOkTokens} tokens，首个失败 ≈${probe.probe.firstFailTarget}，声明上限 ${probe.probe.declaredLimit ?? '无'}，探测 ${probe.probe.probes} 次`
      : '无',
  );
  const lt = suites.find((s) => s.id === 'long-task');
  check(
    '超长任务输出预填充与长输出指标',
    !!lt?.longTask && lt.longTask.inputMaxTokens > 0 && lt.longTask.outputTokens > 0,
    lt?.longTask
      ? `最长输入 ${lt.longTask.inputMaxTokens} tokens 预填充 ${lt.longTask.inputPrefillTps.toFixed(0)} tok/s；长输出 ${lt.longTask.outputTokens} tokens，${lt.longTask.outputTps.toFixed(1)} tok/s，衰减 ${lt.longTask.outputDecayPct.toFixed(1)}%`
      : '无',
  );
  const qb = suites.find((s) => s.id === 'qps-bench');
  const qbScenes = qb?.records.map((r) => r.profileId).filter((v, i, a) => a.indexOf(v) === i) ?? [];
  check(
    'QPS 定额压测双场景产出（有缓存/无缓存独立统计）',
    !!qb && qb.records.length > 0 && qb.records.every((r) => r.ok) && qbScenes.length === 2,
    qb
      ? `场景 ${qbScenes.join('+')}，共 ${qb.records.length} 请求，成功率 ${qb.total.successRate.toFixed(0)}%`
      : '无',
  );

  console.log('\n3) 功能用例');
  const funcResults = await runFuncCases(FUNC_CASES, {
    cfg,
    params: { useJudge: true, judgeModel: '', parallel: 2 },
    signal,
    log: () => {},
  });
  for (const r of funcResults) {
    check(
      `${r.name}（${r.category}）：${Math.round(r.score * 100)}% ${r.detail}`,
      r.ok && r.score >= 0.8,
      r.error ?? '',
    );
  }

  console.log('\n4) 报告生成与导出');
  const report = buildReport({
    cfg,
    perfParams: params,
    funcParams: { useJudge: true, judgeModel: '', parallel: 2 },
    suites,
    funcResults,
    durationMs: 12345,
  });
  check(`综合得分 ${report.score.total}（${report.score.grade}）`, report.score.total > 0);
  check('生成结论条目', report.findings.length >= 3, `${report.findings.length} 条`);
  const md = toMarkdown(report);
  check('Markdown 导出', md.includes('## 性能测试') && md.includes('## 功能测试'), `${md.length} 字符`);
  const html = toHtml(report);
  check('HTML 导出含图表', html.includes('<svg') && html.includes('大模型评测报告'), `${html.length} 字符`);
  if (process.env.SMOKE_HTML_OUT) {
    writeFileSync(process.env.SMOKE_HTML_OUT, html);
    console.log(`   已写入 ${process.env.SMOKE_HTML_OUT}`);
  }

  console.log('\n5) 评分细节');
  for (const p of report.score.perfParts) {
    console.log(`   ${p.label}：${p.score} 分（权重 ${p.weight}）${p.value}`);
  }
  console.log(`   性能 ${report.score.perfScore} / 功能 ${report.score.funcScore} / 综合 ${report.score.total}`);

  console.log('\n6) Anthropic 格式链路（/v1/messages）');
  const anthCfg: EndpointConfig = { ...cfg, format: 'anthropic', model: 'mock-model' };
  const aModels = await listModels(anthCfg);
  check('Anthropic 获取模型列表', aModels.ok && aModels.models.includes('mock-model'), aModels.error ?? '');
  const aPing = await chat(anthCfg, {
    messages: [{ role: 'user', content: '请只回复 OK' }],
    maxTokens: 16,
    stream: false,
  });
  check('Anthropic 非流式对话', aPing.ok && aPing.content.includes('OK'), aPing.error ?? aPing.content);
  const aStream = await chat(anthCfg, {
    messages: [{ role: 'user', content: '用一句话介绍北京' }],
    maxTokens: 64,
    stream: true,
  });
  check(
    'Anthropic 流式对话',
    aStream.ok && aStream.streamed && aStream.content.trim().length > 0 && aStream.ttftMs != null,
    aStream.error ?? `${aStream.chunkCount} 分片 · TTFT ${Math.round(aStream.ttftMs ?? 0)} ms`,
  );
  const aSuites = await runPerfSuites(['baseline'], {
    cfg: anthCfg,
    params,
    signal,
    record: () => {},
    log: () => {},
  });
  const aBase = aSuites.find((s) => s.id === 'baseline');
  check(
    'Anthropic 基线性能套件',
    !!aBase && aBase.total.ok > 0 && aBase.tps.ok > 0,
    aBase ? `成功率 ${aBase.total.successRate.toFixed(0)}% · 吞吐 ${aBase.tps.mean.toFixed(1)} tok/s` : '无结果',
  );
  const anthCases = FUNC_CASES.filter((c) => ['chat-basic', 'instr-json'].includes(c.id));
  const aFunc = await runFuncCases(anthCases, {
    cfg: anthCfg,
    params: { useJudge: false, judgeModel: '', parallel: 2, onlyCategories: [] },
    signal,
    log: () => {},
  });
  check(
    'Anthropic 功能用例',
    aFunc.length === 2 && aFunc.every((r) => r.ok),
    aFunc.map((r) => `${r.name}:${Math.round(r.score * 100)}%`).join('，'),
  );
  const aReport = buildReport({
    cfg: anthCfg,
    perfParams: params,
    funcParams: { useJudge: false, judgeModel: '', parallel: 2, onlyCategories: [] },
    suites: aSuites,
    funcResults: aFunc,
    durationMs: 1234,
  });
  const aHtml = toHtml(aReport);
  check(
    'Anthropic 报告导出',
    aHtml.includes('大模型评测报告') && aHtml.includes('Anthropic Messages'),
    `${aHtml.length} 字符`,
  );

  if (failures > 0) {
    console.error(`\n冒烟测试失败：${failures} 项未通过`);
    process.exit(1);
  }
  console.log('\n冒烟测试全部通过');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
