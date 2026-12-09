// 性能测试套件：基线 / 并发压测 / 长输出 / 长上下文 / 稳定性

import { chat, estimateMessagesTokens, estimateTokens } from '../lib/client';
import { buildStats, errorBreakdown, fmtMs, fmtNum, fmtPct, fmtRate, percentile, throughputOf } from '../lib/stats';
import { renderVisionFixture } from '../kvv/vision';
import type {
  CapacityProfileSummary,
  CapacitySummary,
  ChatMessage,
  ContextProbeSummary,
  EndpointConfig,
  LogLevel,
  LongTaskSummary,
  PerfParams,
  PerfSuiteResult,
  PerfTable,
  RequestRecord,
} from '../types';

export interface PerfSuiteContext {
  cfg: EndpointConfig;
  params: PerfParams;
  signal: AbortSignal;
  record: (r: RequestRecord) => void;
  log: (msg: string, level?: LogLevel) => void;
  /** 本次运行中已完成的套件结果（用于跨套件复用上下文上限等结论） */
  prior?: PerfSuiteResult[];
}

export interface PerfSuiteDef {
  id: string;
  name: string;
  desc: string;
  estimate: (p: PerfParams) => number;
  run: (ctx: PerfSuiteContext) => Promise<PerfSuiteResult>;
}

let seq = 0;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

function nonce(): string {
  return Math.random().toString(36).slice(2, 8);
}

interface OneRequestOptions {
  suiteId: string;
  label: string;
  concurrency: number;
  index: number;
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
  profileId?: string;
  profileName?: string;
  /** 记录输出进度时间点（用于长输出分段吞吐分析） */
  trackProgress?: boolean;
}

export async function oneRequest(
  ctx: PerfSuiteContext,
  o: OneRequestOptions,
): Promise<RequestRecord> {
  const t0 = performance.now();
  const samples: { t: number; c: number }[] = [];
  let cum = 0;
  // ITL 采样：相邻内容分片的到达间隔（首分片不计——它的间隔是 TTFT，不属于解码段）。
  // 流式时总是采集；数组上限防止超长输出占内存（几千分片已足够代表）。
  const streaming = o.stream ?? ctx.cfg.stream;
  const deltaGaps: number[] = [];
  let lastDeltaAt = -1;
  const onDelta = streaming
    ? (text: string) => {
        const now = performance.now() - t0;
        if (lastDeltaAt >= 0 && deltaGaps.length < 8192) deltaGaps.push(now - lastDeltaAt);
        lastDeltaAt = now;
        if (o.trackProgress) {
          cum += text.length;
          samples.push({ t: now, c: cum });
        }
      }
    : undefined;
  const r = await chat(ctx.cfg, {
    messages: o.messages,
    maxTokens: o.maxTokens,
    temperature: o.temperature,
    stream: streaming,
    signal: ctx.signal,
    onDelta,
  });
  let progressMarksMs: [number, number] | null = null;
  if (o.trackProgress && r.streamed && samples.length > 3) {
    const total = samples[samples.length - 1].c;
    const at = (frac: number): number | null => {
      const target = total * frac;
      const hit = samples.find((s) => s.c >= target);
      return hit ? hit.t : null;
    };
    const m1 = at(1 / 3);
    const m2 = at(2 / 3);
    if (m1 != null && m2 != null && m2 > m1) progressMarksMs = [m1, m2];
  }
  const decodeMs =
    r.streamed && r.ttftMs != null ? Math.max(1, r.totalMs - r.ttftMs) : Math.max(1, r.totalMs);
  // ITL（genai-perf 口径）：解码段耗时 ÷（输出 token 数 − 1）。无 usage 时用分片数近似。
  const outUnits = r.completionTokens > 1 ? r.completionTokens : r.chunkCount;
  const itlMs = r.ok && r.streamed && outUnits > 1 ? decodeMs / (outUnits - 1) : null;
  // ITL 波动：分片到达间隔的 P95，捕捉流式卡顿（样本太少则不具有统计意义）
  const itlP95Ms =
    deltaGaps.length >= 4 ? percentile([...deltaGaps].sort((a, b) => a - b), 95) : null;
  const rec: RequestRecord = {
    id: nextId(o.suiteId),
    suiteId: o.suiteId,
    label: o.label,
    concurrency: o.concurrency,
    index: o.index,
    ok: r.ok,
    status: r.status,
    error: r.error,
    ttftMs: r.ttftMs,
    totalMs: r.totalMs,
    promptTokens: r.promptTokens,
    completionTokens: r.completionTokens,
    tokensEstimated: r.tokensEstimated,
    tps: r.ok ? (r.completionTokens / decodeMs) * 1000 : 0,
    itlMs,
    itlP95Ms,
    content: r.content,
    reasoning: r.reasoning,
    finishReason: r.finishReason,
    chunkCount: r.chunkCount,
    startedAt: Date.now() - r.totalMs,
    profileId: o.profileId,
    profileName: o.profileName,
    progressMarksMs,
  };
  ctx.record(rec);
  return rec;
}

async function runPool(
  total: number,
  concurrency: number,
  signal: AbortSignal,
  worker: (i: number) => Promise<void>,
): Promise<void> {
  let next = 0;
  const runners = Array.from({ length: Math.max(1, Math.min(concurrency, total)) }, async () => {
    for (;;) {
      if (signal.aborted) return;
      const i = next++;
      if (i >= total) return;
      await worker(i);
    }
  });
  await Promise.all(runners);
}

function finish(
  def: { id: string; name: string; desc: string },
  records: RequestRecord[],
  startedAt: number,
  extra: Partial<PerfSuiteResult> = {},
): PerfSuiteResult {
  const ok = records.filter((r) => r.ok);
  const truncated = ok.filter((r) => r.finishReason === 'length').length;
  const notes = [...(extra.notes ?? [])];
  if (records.length && !ok.length) {
    notes.push('所有请求均失败，请检查地址、密钥、模型 ID 或跨域设置。');
  }
  if (truncated > 0) {
    notes.push(
      `有 ${truncated} 个请求因达到 max_tokens 上限被截断（finish_reason=length），属于预期行为。`,
    );
  }
  if (ok.some((r) => r.tokensEstimated)) {
    notes.push('部分请求未返回 usage，token 数为本地估算值，吞吐指标仅供参考。');
  }
  if (ok.length && ok.every((r) => r.ttftMs == null)) {
    notes.push('未使用流式请求，无法测量首 token 延迟（TTFT）。');
  }
  return {
    id: def.id,
    name: def.name,
    desc: def.desc,
    durationMs: Date.now() - startedAt,
    records,
    ttft: buildStats(records, (r) => r.ttftMs),
    total: buildStats(records, (r) => r.totalMs),
    tps: buildStats(records, (r) => (r.tps > 0 ? r.tps : null)),
    itl: buildStats(records, (r) => r.itlMs),
    table: extra.table,
    tables: extra.tables,
    kpis: extra.kpis,
    charts: extra.charts,
    capacity: extra.capacity,
    probe: extra.probe,
    longTask: extra.longTask,
    series: extra.series,
    notes,
  };
}

/* ------------------------------ 1. 基线 ------------------------------ */

const BASELINE_PROMPTS = [
  '请用一句话说明什么是大语言模型。',
  '用两点解释为什么需要负载均衡。',
  '简述 HTTP 与 HTTPS 的核心区别。',
  '用一句话介绍向量数据库的用途。',
  '简要说明什么是首 token 延迟。',
];

const baseline: PerfSuiteDef = {
  id: 'baseline',
  name: '单并发基线',
  desc: '串行发送若干短请求，测量首 token 延迟（TTFT）、端到端耗时与解码吞吐。',
  estimate: (p) => p.baselineCount + (p.warmup ? 1 : 0) + 2,
  async run(ctx) {
    const startedAt = Date.now();
    const records: RequestRecord[] = [];
    if (ctx.params.warmup) {
      ctx.log('基线：预热请求（不计入统计）');
      await chat(ctx.cfg, {
        messages: [{ role: 'user', content: '你好' }],
        maxTokens: 16,
        stream: ctx.cfg.stream,
        signal: ctx.signal,
      });
    }
    for (let i = 0; i < ctx.params.baselineCount; i++) {
      if (ctx.signal.aborted) break;
      const prompt = `${BASELINE_PROMPTS[i % BASELINE_PROMPTS.length]}（编号 ${nonce()}）`;
      const rec = await oneRequest(ctx, {
        suiteId: 'baseline',
        label: `基线 #${i + 1}`,
        concurrency: 1,
        index: i,
        messages: [{ role: 'user', content: prompt }],
        maxTokens: 160,
      });
      records.push(rec);
      ctx.log(
        `基线 #${i + 1}：${rec.ok ? `TTFT ${fmtMs(rec.ttftMs)}，总耗时 ${fmtMs(rec.totalMs)}，${fmtNum(rec.tps)} tok/s` : `失败 - ${rec.error}`}`,
        rec.ok ? 'info' : 'error',
      );
    }

    // 冷/热 TTFT 对比：同一固定前缀连发两次，第二次应命中缓存使 TTFT 更短（不进基线统计）
    let ttftCold: number | null = null;
    let ttftHot: number | null = null;
    if (!ctx.signal.aborted && ctx.cfg.stream) {
      const coldHotPrompt = '请简述 TCP 三次握手的过程。';
      const coldRec = await oneRequest(ctx, {
        suiteId: 'baseline',
        label: 'TTFT·冷启动',
        concurrency: 1,
        index: 9001,
        messages: [{ role: 'user', content: coldHotPrompt }],
        maxTokens: 120,
      });
      const hotRec = await oneRequest(ctx, {
        suiteId: 'baseline',
        label: 'TTFT·热启动（同前缀）',
        concurrency: 1,
        index: 9002,
        messages: [{ role: 'user', content: coldHotPrompt }],
        maxTokens: 120,
      });
      ttftCold = coldRec.ok ? coldRec.ttftMs : null;
      ttftHot = hotRec.ok ? hotRec.ttftMs : null;
      if (ttftCold != null && ttftHot != null) {
        ctx.log(
          `TTFT 冷/热对比：冷启动 ${fmtMs(ttftCold)} → 热启动 ${fmtMs(ttftHot)}（热启动更快说明缓存生效）`,
          'info',
        );
      }
    }
    const speedup = ttftCold != null && ttftHot != null && ttftCold > 0 ? ttftCold / ttftHot : null;
    return finish(this, records, startedAt, {
      kpis: [
        {
          label: 'TTFT 冷启动',
          value: ttftCold != null ? fmtMs(ttftCold) : '—',
          sub: '首次请求（前缀未缓存）',
        },
        {
          label: 'TTFT 热启动',
          value: ttftHot != null ? fmtMs(ttftHot) : '—',
          sub: speedup != null ? `同前缀二次请求，加速 ${speedup.toFixed(2)}×（>1 说明缓存生效）` : '同前缀二次请求',
        },
      ],
      notes:
        ttftCold != null && ttftHot != null
          ? [`冷/热 TTFT 分离：冷启动 ${fmtMs(ttftCold)}，热启动 ${fmtMs(ttftHot)}。热启动显著更快说明前缀缓存命中；两者接近则说明缓存未生效或未开启。`]
          : [],
      series: [
        {
          name: 'TTFT',
          unit: 'ms',
          points: records.filter((r) => r.ok && r.ttftMs != null).map((r, i) => ({ x: i + 1, y: r.ttftMs! })),
        },
        {
          name: '总耗时',
          unit: 'ms',
          points: records.filter((r) => r.ok).map((r, i) => ({ x: i + 1, y: r.totalMs })),
        },
      ],
    });
  },
};

/* ------------------------------ 2. 并发压测 ------------------------------ */

const LOAD_PROMPT =
  '请用三点说明分布式系统设计中最常见的性能瓶颈，并给出对应的优化思路。';

const concurrency: PerfSuiteDef = {
  id: 'concurrency',
  name: '并发压测',
  desc: '按不同并发级别发送等量请求，观察延迟、吞吐（QPS）与成功率随并发的变化。',
  estimate: (p) => p.concurrencyLevels.reduce((a, c) => a + p.requestsPerLevel, 0),
  async run(ctx) {
    const startedAt = Date.now();
    const records: RequestRecord[] = [];
    const rows: (string | number)[][] = [];
    const levels: { level: number; qps: number; rpm: number; tpm: number }[] = [];
    const p50Series: { x: string | number; y: number }[] = [];
    const p95Series: { x: string | number; y: number }[] = [];
    const qpsSeries: { x: string | number; y: number }[] = [];

    for (const level of ctx.params.concurrencyLevels) {
      if (ctx.signal.aborted) break;
      const total = ctx.params.requestsPerLevel;
      ctx.log(`并发压测：并发 ${level}，共 ${total} 个请求`);
      const levelStart = Date.now();
      const levelRecords: RequestRecord[] = [];
      await runPool(total, level, ctx.signal, async (i) => {
        const rec = await oneRequest(ctx, {
          suiteId: 'concurrency',
          label: `并发${level} #${i + 1}`,
          concurrency: level,
          index: i,
          messages: [{ role: 'user', content: `${LOAD_PROMPT}（编号 ${nonce()}）` }],
          maxTokens: 200,
        });
        levelRecords.push(rec);
        records.push(rec);
      });
      const wall = (Date.now() - levelStart) / 1000;
      const okCount = levelRecords.filter((r) => r.ok).length;
      const ttft = buildStats(levelRecords, (r) => r.ttftMs);
      const totalStat = buildStats(levelRecords, (r) => r.totalMs);
      const tps = buildStats(levelRecords, (r) => (r.tps > 0 ? r.tps : null));
      const tp = throughputOf(levelRecords, Date.now() - levelStart);
      const qps = wall > 0 ? okCount / wall : 0;
      rows.push([
        level,
        total,
        `${okCount}/${total}`,
        fmtPct(totalStat.successRate, 0),
        fmtMs(ttft.p50),
        fmtMs(ttft.p95),
        fmtMs(totalStat.p50),
        fmtMs(totalStat.p95),
        fmtNum(qps, 2),
        fmtNum(tps.mean),
        fmtRate(tp.rpm),
        fmtRate(tp.tpm),
      ]);
      p50Series.push({ x: `C${level}`, y: Math.round(ttft.p50) });
      p95Series.push({ x: `C${level}`, y: Math.round(ttft.p95) });
      qpsSeries.push({ x: `C${level}`, y: Number(qps.toFixed(2)) });
      levels.push({ level, qps, rpm: tp.rpm, tpm: tp.tpm });
      const errs = errorBreakdown(levelRecords);
      ctx.log(
        `并发 ${level} 完成：成功率 ${fmtPct(totalStat.successRate, 0)}，QPS ${fmtNum(qps, 2)}，RPM ${fmtRate(tp.rpm)}，TPM ${fmtRate(tp.tpm)}，P95 ${fmtMs(totalStat.p95)}${
          errs.length ? `，错误：${errs.map((e) => `${e.label}×${e.count}`).join('、')}` : ''
        }`,
        errs.length ? 'warn' : 'success',
      );
    }

    const table: PerfTable = {
      title: '各并发级别指标',
      columns: [
        '并发',
        '请求数',
        '成功',
        '成功率',
        'TTFT P50',
        'TTFT P95',
        '总耗时 P50',
        '总耗时 P95',
        'QPS',
        '平均吞吐 tok/s',
        'RPM',
        'TPM',
      ],
      rows,
    };
    const notes: string[] = [];
    const first = levels[0];
    const last = levels[levels.length - 1];
    if (first && last && levels.length > 1 && first.qps > 0) {
      const gain = last.qps / first.qps;
      notes.push(
        `并发从 ${first.level} 提升到 ${last.level} 时，QPS 由 ${fmtNum(first.qps, 2)} 变为 ${fmtNum(last.qps, 2)}（${gain >= 1.5 ? '具备良好扩展性' : gain >= 1.05 ? '扩展收益有限' : '出现负扩展，疑似排队或限流'}）。`,
      );
    }
    const peak = levels.reduce<typeof levels[number] | null>(
      (best, l) => (!best || l.tpm > best.tpm ? l : best),
      null,
    );
    if (peak) {
      notes.push(
        `本套件峰值吞吐出现在并发 ${peak.level}：TPM ${fmtRate(peak.tpm)}、RPM ${fmtRate(peak.rpm)}。`,
      );
    }
    return finish(this, records, startedAt, { table, notes, series: [
      { name: 'TTFT P50', unit: 'ms', points: p50Series },
      { name: 'TTFT P95', unit: 'ms', points: p95Series },
      { name: 'QPS', unit: 'req/s', points: qpsSeries },
    ] });
  },
};

/* ------------------------------ 3. 比例×并发容量 ------------------------------ */

export interface LoadProfile {
  id: string;
  name: string;
  /** 目标「输入:输出」token 比例 */
  ratio: string;
  /** 目标输入 tokens */
  inputTokens: number;
  /** 目标输出 tokens（同时作为 max_tokens 上限） */
  outputTokens: number;
  /** 典型业务场景说明 */
  scene: string;
  build: (nonce: string) => string;
}

export const LOAD_PROFILES: LoadProfile[] = [
  {
    id: 'short',
    name: '短问答',
    ratio: '1:1',
    inputTokens: 200,
    outputTokens: 200,
    scene: '客服问答、意图识别等高频短交互',
    build: (n) =>
      `【压测·短问答】以下是一条用户咨询背景：\n\n${buildLongContext(120)}\n\n请用约 150 字说明应当如何处理。（编号 ${n}）`,
  },
  {
    id: 'balanced',
    name: '均衡对话',
    ratio: '2:1',
    inputTokens: 800,
    outputTokens: 400,
    scene: '带上下文的常规对话、文档问答',
    build: (n) =>
      `【压测·均衡对话】以下是一段材料：\n\n${buildLongContext(700)}\n\n请用约 300 字总结其中的要点，并给出两条实施建议。（编号 ${n}）`,
  },
  {
    id: 'long-input',
    name: '长文理解',
    ratio: '32:1',
    inputTokens: 4000,
    outputTokens: 128,
    scene: '长文档摘要、RAG 检索增强、代码库分析',
    build: (n) =>
      `【压测·长文理解】以下是一段材料：\n\n${buildLongContext(4000)}\n\n请用不超过 100 字概括这段材料的核心内容。（编号 ${n}）`,
  },
  {
    id: 'long-output',
    name: '长文生成',
    ratio: '1:8',
    inputTokens: 200,
    outputTokens: 1600,
    scene: '报告撰写、代码生成、长内容创作',
    build: (n) =>
      `【压测·长文生成】背景：\n\n${buildLongContext(120)}\n\n请系统地讲解 Transformer 架构的工作原理，包括自注意力、多头注意力、位置编码、残差连接与层归一化，并说明训练与推理阶段的差异。要求内容详实、分点阐述，不少于 1200 字。（编号 ${n}）`,
  },
];

/** 把比例统一成「X:1」或「1:X」的可读写法 */
function ratioText(input: number, output: number): string {
  if (!input || !output) return '—';
  if (input >= output) return `${(input / output).toFixed(1)}:1`;
  return `1:${(output / input).toFixed(1)}`;
}

const capacity: PerfSuiteDef = {
  id: 'capacity',
  name: '比例×并发容量',
  desc: '按不同「输入:输出」比例的负载画像逐级加压，测定各比例下可支撑的最大并发，以及对应的 RPM / TPM 量级。',
  estimate: (p) =>
    p.capacityProfiles.length * p.capacityLevels.length * p.capacityRequestsPerLevel,
  async run(ctx) {
    const startedAt = Date.now();
    const records: RequestRecord[] = [];
    const p = ctx.params;
    const profiles = LOAD_PROFILES.filter((pr) => p.capacityProfiles.includes(pr.id));
    const levels = [...new Set(p.capacityLevels)].filter((n) => n > 0).sort((a, b) => a - b);
    const perLevel = Math.max(1, p.capacityRequestsPerLevel);
    const slaMs = p.capacitySlaMs;
    const minSuccess = p.capacityMinSuccess;

    const summaryRows: (string | number)[][] = [];
    const detailRows: (string | number)[][] = [];
    const summaries: CapacityProfileSummary[] = [];
    const tpmSeries: { name: string; values: number[] }[] = [];
    const rpmSeries: { name: string; values: number[] }[] = [];
    const notes: string[] = [];

    if (!profiles.length || !levels.length) {
      notes.push('未选择负载画像或并发级别，本套件未执行。');
      return finish(this, records, startedAt, { notes });
    }

    notes.push(
      `达标线：成功率 ≥ ${minSuccess}% 且端到端耗时 P95 ≤ ${fmtMs(slaMs)}；「最大可用并发」取满足达标线的最高并发级别。`,
    );
    notes.push(
      'RPM / TPM 按每个并发级别的实际墙钟耗时换算，只统计成功请求；TPM = 输入 tokens + 输出 tokens。',
    );

    for (const prof of profiles) {
      if (ctx.signal.aborted) break;
      const perLevelStats: {
        level: number;
        okCount: number;
        total: number;
        successRate: number;
        p95: number;
        ttftP95: number;
        rpm: number;
        tpm: number;
        inputTpm: number;
        outputTpm: number;
        avgIn: number;
        avgOut: number;
        meets: boolean;
      }[] = [];

      for (const level of levels) {
        if (ctx.signal.aborted) break;
        ctx.log(`${prof.name}：并发 ${level}，共 ${perLevel} 个请求`);
        const levelStart = Date.now();
        const levelRecords: RequestRecord[] = [];
        await runPool(perLevel, level, ctx.signal, async (i) => {
          const rec = await oneRequest(ctx, {
            suiteId: 'capacity',
            label: `${prof.name} C${level} #${i + 1}`,
            concurrency: level,
            index: i,
            messages: [{ role: 'user', content: prof.build(nonce()) }],
            maxTokens: prof.outputTokens,
            temperature: 0.3,
            profileId: prof.id,
            profileName: prof.name,
          });
          levelRecords.push(rec);
          records.push(rec);
        });
        const wallMs = Date.now() - levelStart;
        const tp = throughputOf(levelRecords, wallMs);
        const tot = buildStats(levelRecords, (r) => r.totalMs);
        const ttft = buildStats(levelRecords, (r) => r.ttftMs);
        const okRecs = levelRecords.filter((r) => r.ok);
        const avgIn = okRecs.length ? okRecs.reduce((a, r) => a + r.promptTokens, 0) / okRecs.length : 0;
        const avgOut = okRecs.length
          ? okRecs.reduce((a, r) => a + r.completionTokens, 0) / okRecs.length
          : 0;
        const meets = tot.successRate >= minSuccess && tot.p95 <= slaMs;
        perLevelStats.push({
          level,
          okCount: okRecs.length,
          total: levelRecords.length,
          successRate: tot.successRate,
          p95: tot.p95,
          ttftP95: ttft.p95,
          rpm: tp.rpm,
          tpm: tp.tpm,
          inputTpm: tp.inputTpm,
          outputTpm: tp.outputTpm,
          avgIn,
          avgOut,
          meets,
        });
        detailRows.push([
          prof.name,
          level,
          `${okRecs.length}/${levelRecords.length}`,
          fmtPct(tot.successRate, 0),
          fmtMs(ttft.p95),
          fmtMs(tot.p95),
          fmtRate(tp.rpm),
          fmtRate(tp.inputTpm),
          fmtRate(tp.outputTpm),
          fmtRate(tp.tpm),
          meets ? '达标' : tot.successRate < minSuccess ? '成功率不足' : 'P95 超线',
        ]);
        ctx.log(
          `${prof.name} 并发 ${level}：成功率 ${fmtPct(tot.successRate, 0)}，P95 ${fmtMs(tot.p95)}，RPM ${fmtRate(tp.rpm)}，TPM ${fmtRate(tp.tpm)} —— ${meets ? '达标' : '不达标'}`,
          meets ? 'success' : 'warn',
        );
        // 全部失败时继续加压没有意义，提前结束该画像
        if (levelRecords.length && okRecs.length === 0) {
          ctx.log(`${prof.name}：并发 ${level} 全部失败，停止继续加压`, 'error');
          notes.push(`${prof.name} 在并发 ${level} 时请求全部失败，已停止继续加压。`);
          break;
        }
      }

      const okLevels = perLevelStats.filter((s) => s.meets);
      const best = okLevels.length ? okLevels[okLevels.length - 1] : null;
      const peakRpmStat = perLevelStats.reduce<(typeof perLevelStats)[number] | null>(
        (b, s) => (!b || s.rpm > b.rpm ? s : b),
        null,
      );
      const peakTpmStat = perLevelStats.reduce<(typeof perLevelStats)[number] | null>(
        (b, s) => (!b || s.tpm > b.tpm ? s : b),
        null,
      );
      const maxTested = perLevelStats.length ? perLevelStats[perLevelStats.length - 1].level : 0;
      const firstFail = perLevelStats.find((s) => !s.meets);
      let limitReason: string;
      if (!perLevelStats.length) limitReason = '未执行';
      else if (!best) {
        limitReason = `最低并发 ${perLevelStats[0].level} 即不达标（${
          perLevelStats[0].successRate < minSuccess ? '成功率不足' : 'P95 超线'
        }）`;
      } else if (!firstFail) {
        limitReason = `并发 ${maxTested} 仍达标，未触及上限`;
      } else {
        limitReason = `并发 ${firstFail.level} 时${
          firstFail.successRate < minSuccess
            ? `成功率降至 ${fmtPct(firstFail.successRate, 0)}`
            : `P95 升至 ${fmtMs(firstFail.p95)}`
        }`;
      }

      const avgIn = perLevelStats.length
        ? perLevelStats.reduce((a, s) => a + s.avgIn, 0) / perLevelStats.length
        : 0;
      const avgOut = perLevelStats.length
        ? perLevelStats.reduce((a, s) => a + s.avgOut, 0) / perLevelStats.length
        : 0;

      const summary: CapacityProfileSummary = {
        id: prof.id,
        name: prof.name,
        targetRatio: prof.ratio,
        inputTokens: Math.round(avgIn),
        outputTokens: Math.round(avgOut),
        actualRatio: ratioText(avgIn, avgOut),
        maxOkConcurrency: best ? best.level : 0,
        atRpm: best ? best.rpm : 0,
        atTpm: best ? best.tpm : 0,
        peakRpm: peakRpmStat ? peakRpmStat.rpm : 0,
        peakTpm: peakTpmStat ? peakTpmStat.tpm : 0,
        peakRpmConcurrency: peakRpmStat ? peakRpmStat.level : 0,
        peakTpmConcurrency: peakTpmStat ? peakTpmStat.level : 0,
        limitReason,
      };
      summaries.push(summary);

      summaryRows.push([
        prof.name,
        prof.ratio,
        `${summary.inputTokens} / ${summary.outputTokens}`,
        summary.actualRatio,
        summary.maxOkConcurrency || '不达标',
        fmtRate(summary.atRpm),
        fmtRate(summary.atTpm),
        `${fmtRate(summary.peakRpm)}（C${summary.peakRpmConcurrency}）`,
        `${fmtRate(summary.peakTpm)}（C${summary.peakTpmConcurrency}）`,
        limitReason,
      ]);
      tpmSeries.push({ name: prof.name, values: perLevelStats.map((s) => Math.round(s.tpm)) });
      rpmSeries.push({ name: prof.name, values: perLevelStats.map((s) => Math.round(s.rpm)) });

      notes.push(
        `${prof.name}（目标 ${prof.ratio}，实测 ${summary.actualRatio}）：最大可用并发 ${summary.maxOkConcurrency || '不达标'}，该并发下 RPM ${fmtRate(summary.atRpm)}、TPM ${fmtRate(summary.atTpm)}；峰值 TPM ${fmtRate(summary.peakTpm)}（并发 ${summary.peakTpmConcurrency}）。${limitReason}。`,
      );
    }

    const capacitySummary: CapacitySummary = {
      profiles: summaries,
      peakRpm: summaries.reduce((a, s) => Math.max(a, s.peakRpm), 0),
      peakTpm: summaries.reduce((a, s) => Math.max(a, s.peakTpm), 0),
      maxLevelTested: levels.length ? levels[levels.length - 1] : 0,
      minOkConcurrency: summaries.length
        ? summaries.reduce((a, s) => Math.min(a, s.maxOkConcurrency), Number.POSITIVE_INFINITY)
        : 0,
    };

    const table: PerfTable = {
      title: '各输入输出比例的并发容量与吞吐',
      columns: [
        '负载画像',
        '目标比例',
        '实测输入/输出 tokens',
        '实测比例',
        '最大可用并发',
        '该并发 RPM',
        '该并发 TPM',
        '峰值 RPM',
        '峰值 TPM',
        '限制因素',
      ],
      rows: summaryRows,
    };
    const detailTable: PerfTable = {
      title: '各画像逐级并发明细',
      columns: [
        '画像',
        '并发',
        '成功',
        '成功率',
        'TTFT P95',
        '总耗时 P95',
        'RPM',
        '输入 TPM',
        '输出 TPM',
        '总 TPM',
        '判定',
      ],
      rows: detailRows,
    };

    return finish(this, records, startedAt, {
      table,
      tables: [detailTable],
      notes,
      capacity: capacitySummary,
      kpis: [
        {
          label: '峰值总 TPM',
          value: fmtRate(capacitySummary.peakTpm),
          sub: '所有画像 / 并发级别中的最大值',
        },
        {
          label: '峰值 RPM',
          value: fmtRate(capacitySummary.peakRpm),
          sub: '每分钟完成请求数',
        },
        {
          label: '最低可用并发',
          value: String(capacitySummary.minOkConcurrency || '不达标'),
          sub: '各画像最大可用并发的最小值',
        },
        {
          label: '达标画像',
          value: `${summaries.filter((s) => s.maxOkConcurrency > 0).length}/${summaries.length}`,
          sub: `最高测试并发 ${capacitySummary.maxLevelTested}`,
        },
      ],
      charts: [
        {
          title: '总 TPM 随并发变化',
          unit: 'tokens/分钟',
          categories: levels.map((l) => `C${l}`),
          series: tpmSeries,
        },
        {
          title: 'RPM 随并发变化',
          unit: '请求/分钟',
          categories: levels.map((l) => `C${l}`),
          series: rpmSeries,
        },
      ],
    });
  },
};

/* ------------------------------ 4. 长输出 ------------------------------ */

const longOutput: PerfSuiteDef = {
  id: 'long-output',
  name: '长文本生成',
  desc: '要求模型输出较长内容，测量持续解码吞吐与稳定性。',
  estimate: (p) => p.longOutputCount,
  async run(ctx) {
    const startedAt = Date.now();
    const records: RequestRecord[] = [];
    for (let i = 0; i < ctx.params.longOutputCount; i++) {
      if (ctx.signal.aborted) break;
      ctx.log(`长输出 #${i + 1}：目标 ${ctx.params.longOutputTokens} tokens`);
      const rec = await oneRequest(ctx, {
        suiteId: 'long-output',
        label: `长输出 #${i + 1}`,
        concurrency: 1,
        index: i,
        messages: [
          {
            role: 'user',
            content:
              '请系统地讲解 Transformer 架构的工作原理，包括自注意力、多头注意力、位置编码、残差连接与层归一化，并说明训练与推理阶段的差异。要求内容详实、分点阐述。',
          },
        ],
        maxTokens: ctx.params.longOutputTokens,
        temperature: 0.3,
      });
      records.push(rec);
      ctx.log(
        `长输出 #${i + 1}：${rec.ok ? `输出 ${rec.completionTokens} tokens，${fmtNum(rec.tps)} tok/s，总耗时 ${fmtMs(rec.totalMs)}` : `失败 - ${rec.error}`}`,
        rec.ok ? 'info' : 'error',
      );
    }
    return finish(this, records, startedAt);
  },
};

/* ------------------------------ 5. 长上下文 ------------------------------ */

const FILLER = [
  '星辰科技在第三季度完成了供应链系统的全面升级，仓储周转效率提升了约 18%。',
  '研发中心新增了三个算法团队，重点攻关多模态检索与长文本理解方向。',
  '客服部门的平均响应时间从 42 秒缩短到 27 秒，用户满意度同步上升。',
  '海外业务在东南亚市场实现了连续两个季度的正向增长。',
  '数据平台完成了实时链路的改造，端到端延迟中位数下降到 300 毫秒以内。',
  '人力资源部门启动了新一期的技术骨干培养计划，覆盖 120 名工程师。',
  '财务团队把月度结账周期由 5 个工作日压缩到 3 个工作日。',
  '运维团队推动容器化改造，资源利用率提升了三成左右。',
  '市场部围绕开发者生态策划了六场线上技术沙龙，累计报名超过四千人。',
  '安全团队完成了年度渗透测试，并修复了全部高危漏洞。',
  '产品部门把新功能的灰度发布比例从 5% 逐步提升到 50%。',
  '供应链团队与两家新增供应商完成对接，交付准时率提高到 96%。',
];

const NEEDLE = 'XJ-94817-QQ';

export function buildLongContext(targetTokens: number): string {
  const parts: string[] = [];
  let tokens = 0;
  let i = 0;
  // 上限按目标长度估算（每段约 30~45 tokens），留出余量，支持到 1M+ tokens
  const maxParts = Math.min(60000, Math.ceil(targetTokens / 25) + 100);
  while (tokens < targetTokens - 80 && i < maxParts) {
    const p = `第 ${i + 1} 段：${FILLER[i % FILLER.length]}`;
    parts.push(p);
    tokens += estimateTokens(p) + 2;
    i++;
  }
  const pos = Math.floor(Math.random() * (parts.length + 1));
  parts.splice(pos, 0, `【重要记录】本批次货物的订单编号为 ${NEEDLE}，请妥善保管。`);
  return parts.join('\n');
}

const longContext: PerfSuiteDef = {
  id: 'long-context',
  name: '长上下文',
  desc: '构造不同长度的上下文并在中间埋入关键信息，测量预填充延迟与长文本信息提取能力。',
  estimate: (p) => p.contextLengths.length,
  async run(ctx) {
    const startedAt = Date.now();
    const records: RequestRecord[] = [];
    const rows: (string | number)[][] = [];
    for (const len of ctx.params.contextLengths) {
      if (ctx.signal.aborted) break;
      ctx.log(`长上下文：目标约 ${len} tokens`);
      const context = buildLongContext(len);
      const messages: ChatMessage[] = [
        {
          role: 'user',
          content: `以下是一段材料：\n\n${context}\n\n请找出文中出现的订单编号，只输出编号本身，不要输出其他内容。`,
        },
      ];
      const rec = await oneRequest(ctx, {
        suiteId: 'long-context',
        label: `上下文≈${len}`,
        concurrency: 1,
        index: records.length,
        messages,
        maxTokens: 64,
        temperature: 0,
      });
      records.push(rec);
      const hit = rec.ok && rec.content.toUpperCase().includes(NEEDLE);
      const actual = rec.ok ? rec.promptTokens : estimateMessagesTokens(messages);
      rows.push([
        `≈${len}`,
        actual,
        rec.ok ? fmtMs(rec.ttftMs) : '—',
        rec.ok ? fmtMs(rec.totalMs) : '—',
        rec.ok ? (hit ? '命中' : '未命中') : '失败',
        rec.ok ? (rec.content.trim().slice(0, 40) || '(空)') : rec.error || '',
      ]);
      ctx.log(
        `长上下文 ≈${len}：${rec.ok ? `输入 ${actual} tokens，TTFT ${fmtMs(rec.ttftMs)}，${hit ? '成功提取关键信息' : '未能提取关键信息'}` : `失败 - ${rec.error}`}`,
        rec.ok ? (hit ? 'success' : 'warn') : 'error',
      );
    }
    const table: PerfTable = {
      title: '长上下文测试',
      columns: ['目标长度', '实际输入 tokens', 'TTFT', '总耗时', '关键信息', '输出 / 错误'],
      rows,
    };
    return finish(this, records, startedAt, { table });
  },
};

/* ------------------------------ 6. 上下文长度探测 ------------------------------ */

export type ProbeErrorKind = 'overflow' | 'timeout' | 'ratelimit' | 'auth' | 'other';

/** 区分「超出上下文窗口」与其他失败原因 */
export function classifyProbeError(error?: string): ProbeErrorKind {
  if (!error) return 'other';
  const e = error.toLowerCase();
  if (
    /context length|maximum context|context_length|context window|too long|too many tokens|exceed(s|ed)?[\s\S]{0,24}(token|length|limit|context)|reduce the length|prompt is too|input is too|上下文长度|上下文窗口|超出[\s\S]{0,12}(上下文|长度|限制)|maximum number of tokens/.test(
      e,
    )
  ) {
    return 'overflow';
  }
  if (/超时|timeout|timed out/.test(e)) return 'timeout';
  if (/429|rate limit|限流|too many requests/.test(e)) return 'ratelimit';
  if (/401|403|unauthorized|forbidden|invalid api key|authentication/.test(e)) return 'auth';
  return 'other';
}

/** 从服务端报错里解析官方声明的上下文上限 */
export function parseDeclaredLimit(error?: string): number | null {
  if (!error) return null;
  const m =
    error.match(/(\d[\d,]{3,})\s*tokens?/i) ??
    error.match(/(?:context length|上下文长度|上限)[^\d]{0,12}(\d[\d,]{3,})/i);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function probeMessages(targetTokens: number): ChatMessage[] {
  return [
    {
      role: 'user',
      content: `以下是一段材料：\n\n${buildLongContext(targetTokens)}\n\n请只回复 OK，不要输出其他内容。`,
    },
  ];
}

const contextProbe: PerfSuiteDef = {
  id: 'context-probe',
  name: '上下文长度探测',
  desc: '从起始长度开始倍增试探，命中超窗错误后二分收窄，测出模型实际可用的最大上下文长度，并解析服务端声明的上限。',
  estimate: (p) => {
    let n = 0;
    let cur = Math.max(1000, p.probeStart);
    while (cur <= p.probeMax) {
      n++;
      cur *= 2;
    }
    return n + Math.max(0, p.probeBisect);
  },
  async run(ctx) {
    const startedAt = Date.now();
    const records: RequestRecord[] = [];
    const rows: (string | number)[][] = [];
    const p = ctx.params;
    const notes: string[] = [];
    let probes = 0;
    let declaredLimit: number | null = null;
    let inconclusive = false;
    let stoppedReason = '';

    const doProbe = async (target: number) => {
      probes += 1;
      const messages = probeMessages(target);
      const rec = await oneRequest(ctx, {
        suiteId: 'context-probe',
        label: `探测≈${target}`,
        concurrency: 1,
        index: records.length,
        messages,
        maxTokens: 16,
        temperature: 0,
      });
      records.push(rec);
      const actual = rec.ok ? rec.promptTokens : estimateMessagesTokens(messages);
      const kind = rec.ok ? null : classifyProbeError(rec.error);
      if (!rec.ok && kind === 'overflow') {
        const d = parseDeclaredLimit(rec.error);
        if (d && declaredLimit == null) declaredLimit = d;
      }
      const prefill = rec.ok && rec.ttftMs ? (actual / rec.ttftMs) * 1000 : 0;
      rows.push([
        `≈${target}`,
        actual,
        rec.ok ? '成功' : kind === 'overflow' ? '超窗' : kind === 'timeout' ? '超时' : '失败',
        rec.ok ? fmtMs(rec.ttftMs) : '—',
        rec.ok ? fmtNum(prefill) : '—',
        rec.ok ? fmtMs(rec.totalMs) : (rec.error ?? '').slice(0, 90),
      ]);
      ctx.log(
        `探测 ≈${target} tokens：${
          rec.ok
            ? `成功，实际输入 ${actual} tokens，TTFT ${fmtMs(rec.ttftMs)}，预填充 ${fmtNum(prefill)} tok/s`
            : kind === 'overflow'
              ? `超出上下文窗口 —— ${(rec.error ?? '').slice(0, 80)}`
              : `失败（${kind}）—— ${(rec.error ?? '').slice(0, 80)}`
        }`,
        rec.ok ? 'info' : kind === 'overflow' ? 'warn' : 'error',
      );
      return { rec, actual, kind, prefill };
    };

    let lastOk = 0;
    let lastOkActual = 0;
    let lastOkPrefill = 0;
    let firstFail: number | null = null;
    let cur = Math.max(1000, p.probeStart);

    while (cur <= p.probeMax) {
      if (ctx.signal.aborted) {
        stoppedReason = '测试被手动中止';
        break;
      }
      const r = await doProbe(cur);
      if (r.rec.ok) {
        lastOk = cur;
        lastOkActual = r.actual;
        lastOkPrefill = r.prefill;
        cur *= 2;
        continue;
      }
      if (r.kind === 'overflow') {
        firstFail = cur;
        break;
      }
      inconclusive = true;
      stoppedReason =
        r.kind === 'timeout'
          ? `长度 ≈${cur} 时请求超时，无法判定是否超窗`
          : r.kind === 'ratelimit'
            ? `长度 ≈${cur} 时触发限流（429），无法判定是否超窗`
            : r.kind === 'auth'
              ? `长度 ≈${cur} 时鉴权失败，无法判定是否超窗`
              : `长度 ≈${cur} 时请求失败：${(r.rec.error ?? '').slice(0, 80)}`;
      break;
    }

    if (!stoppedReason && firstFail === null && !ctx.signal.aborted) {
      stoppedReason = `已试探到设定上限 ${p.probeMax} tokens 仍未超窗`;
    }

    if (firstFail !== null && p.probeBisect > 0) {
      let lo = lastOk;
      let hi = firstFail;
      for (let i = 0; i < p.probeBisect; i++) {
        if (ctx.signal.aborted) break;
        const mid = Math.round((lo + hi) / 2 / 1000) * 1000;
        if (mid <= lo || mid >= hi) break;
        const r = await doProbe(mid);
        if (r.rec.ok) {
          lo = mid;
          lastOk = mid;
          lastOkActual = r.actual;
          lastOkPrefill = r.prefill;
        } else if (r.kind === 'overflow') {
          hi = mid;
          firstFail = mid;
        } else {
          inconclusive = true;
          stoppedReason = `二分阶段遇到非超窗错误：${(r.rec.error ?? '').slice(0, 60)}`;
          break;
        }
      }
    }

    const probe: ContextProbeSummary = {
      maxOkTokens: lastOkActual,
      firstFailTarget: firstFail,
      declaredLimit,
      prefillTps: lastOkPrefill,
      probes,
      stoppedReason,
      inconclusive,
    };

    if (lastOkActual > 0) {
      notes.push(
        `最大可用上下文约 ${lastOkActual} tokens（目标 ≈${lastOk}）${
          firstFail ? `，在 ≈${firstFail} tokens 时超出窗口` : ''
        }。该长度下预填充吞吐 ${fmtNum(lastOkPrefill)} tok/s。`,
      );
    } else {
      notes.push(`起始长度 ≈${p.probeStart} 即失败，未能测出可用上下文长度。`);
    }
    if (declaredLimit) {
      notes.push(
        `服务端报错中声明的上下文上限为 ${declaredLimit} tokens，可作为官方标称值参考（实测可用值受提示词模板、max_tokens 等影响可能略低）。`,
      );
    }
    if (stoppedReason) notes.push(`探测停止原因：${stoppedReason}。`);
    if (inconclusive) {
      notes.push('本次探测因非超窗错误中断，结果仅供参考，建议排除限流/网络问题后重跑。');
    }
    notes.push(
      `本套件共发起 ${probes} 次探测，输入总量较大，会消耗较多额度；如需节省可调低探测上限或减少二分次数。`,
    );

    const table: PerfTable = {
      title: '上下文长度探测明细',
      columns: ['目标长度', '实际输入 tokens', '结果', 'TTFT', '预填充吞吐 tok/s', '总耗时 / 错误'],
      rows,
    };

    return finish(this, records, startedAt, {
      table,
      notes,
      probe,
      kpis: [
        {
          label: '最大可用上下文',
          value: lastOkActual ? `${fmtRate(lastOkActual)} tokens` : '未测出',
          sub: lastOk ? `目标长度 ≈${lastOk}` : undefined,
        },
        {
          label: '首个失败长度',
          value: firstFail ? `≈${firstFail}` : '未触发',
          sub: firstFail ? '超出上下文窗口' : stoppedReason || undefined,
        },
        {
          label: '服务端声明上限',
          value: declaredLimit ? `${fmtRate(declaredLimit)} tokens` : '未解析到',
          sub: declaredLimit ? '来自报错信息' : '报错中未给出具体数值',
        },
        {
          label: '预填充吞吐',
          value: lastOkPrefill ? `${fmtNum(lastOkPrefill)} tok/s` : '—',
          sub: '最大可用长度下',
        },
        { label: '探测次数', value: String(probes), sub: `上限 ${p.probeMax} tokens` },
      ],
    });
  },
};

/* ------------------------------ 7. 超长任务性能 ------------------------------ */

function longOutputPrompt(target: number, n: string): string {
  const chars = Math.round(target / 1.2);
  return `【压测·超长输出】请撰写一份非常详尽的技术报告，主题是「分布式系统的容量规划与稳定性建设」，要求不少于 ${chars} 字，分多个章节展开，包含背景、方法、案例与总结。（编号 ${n}）`;
}

const longTask: PerfSuiteDef = {
  id: 'long-task',
  name: '超长任务性能',
  desc: '测量长输入的预填充吞吐，以及长输出持续解码时的吞吐衰减与截断情况。',
  estimate: (p) => p.longTaskInputs.length + p.longTaskOutputs.length,
  async run(ctx) {
    const startedAt = Date.now();
    const records: RequestRecord[] = [];
    const p = ctx.params;
    const notes: string[] = [];
    const inputRows: (string | number)[][] = [];
    const outputRows: (string | number)[][] = [];

    // 复用上下文探测结论，裁剪会必然失败的输入阶梯
    const probeSuite = ctx.prior?.find((s) => s.id === 'context-probe');
    const limit = probeSuite?.probe?.maxOkTokens ?? null;
    let inputs = [...p.longTaskInputs].filter((n) => n > 0).sort((a, b) => a - b);
    if (limit && limit > 0) {
      const kept = inputs.filter((n) => n <= limit * 0.95);
      const dropped = inputs.filter((n) => n > limit * 0.95);
      if (dropped.length) {
        notes.push(
          `已探测到可用上下文约 ${limit} tokens，长输入阶梯中超过该长度的 ${dropped
            .map((n) => `≈${n}`)
            .join('、')} 已跳过（如需测试请调低阶梯或提高探测上限）。`,
        );
      }
      inputs = kept;
    }

    const prefillValues: number[] = [];
    let inputMaxTokens = 0;
    let inputPrefillTps = 0;
    let inputAllOk = true;

    for (const target of inputs) {
      if (ctx.signal.aborted) break;
      const messages: ChatMessage[] = [
        {
          role: 'user',
          content: `以下是一段材料：\n\n${buildLongContext(target)}\n\n请用一句话概括这段材料的主题。`,
        },
      ];
      const rec = await oneRequest(ctx, {
        suiteId: 'long-task',
        label: `长输入≈${target}`,
        concurrency: 1,
        index: records.length,
        messages,
        maxTokens: 48,
        temperature: 0,
      });
      records.push(rec);
      const actual = rec.ok ? rec.promptTokens : estimateMessagesTokens(messages);
      const prefill = rec.ok && rec.ttftMs ? (actual / rec.ttftMs) * 1000 : 0;
      const kind = rec.ok ? null : classifyProbeError(rec.error);
      inputRows.push([
        `≈${target}`,
        actual,
        rec.ok ? fmtMs(rec.ttftMs) : '—',
        rec.ok ? fmtNum(prefill) : '—',
        rec.ok ? fmtMs(rec.totalMs) : '—',
        rec.ok ? '成功' : kind === 'overflow' ? '超窗' : '失败',
        rec.ok ? '' : (rec.error ?? '').slice(0, 70),
      ]);
      prefillValues.push(Math.round(prefill));
      if (rec.ok) {
        if (actual >= inputMaxTokens) {
          inputMaxTokens = actual;
          inputPrefillTps = prefill;
        }
      } else {
        inputAllOk = false;
      }
      ctx.log(
        `长输入 ≈${target}：${
          rec.ok
            ? `实际 ${actual} tokens，TTFT ${fmtMs(rec.ttftMs)}，预填充 ${fmtNum(prefill)} tok/s`
            : `失败 —— ${(rec.error ?? '').slice(0, 80)}`
        }`,
        rec.ok ? 'info' : 'warn',
      );
    }

    const segSeries: { name: string; values: number[] }[] = [];
    const outputCharts: {
      categories: string[];
      series: { name: string; values: number[] }[];
    } = { categories: ['前段', '中段', '后段'], series: segSeries };
    let outTarget = 0;
    let outTokens = 0;
    let outTps = 0;
    let outDecay = 0;
    let outTruncated = false;

    for (const target of [...p.longTaskOutputs].filter((n) => n > 0).sort((a, b) => a - b)) {
      if (ctx.signal.aborted) break;
      const rec = await oneRequest(ctx, {
        suiteId: 'long-task',
        label: `长输出→${target}`,
        concurrency: 1,
        index: records.length,
        messages: [{ role: 'user', content: longOutputPrompt(target, nonce()) }],
        maxTokens: target,
        temperature: 0.3,
        trackProgress: true,
      });
      records.push(rec);
      const marks = rec.progressMarksMs;
      let front = 0;
      let mid = 0;
      let back = 0;
      if (rec.ok && marks && rec.ttftMs != null) {
        const third = rec.completionTokens / 3;
        front = (third / Math.max(1, marks[0] - rec.ttftMs)) * 1000;
        mid = (third / Math.max(1, marks[1] - marks[0])) * 1000;
        back = (third / Math.max(1, rec.totalMs - marks[1])) * 1000;
      }
      const decay = front > 0 ? ((front - back) / front) * 100 : 0;
      const truncated = rec.finishReason === 'length';
      outputRows.push([
        `→${target}`,
        rec.ok ? rec.completionTokens : '—',
        rec.ok ? fmtNum(rec.tps) : '—',
        front ? fmtNum(front) : '—',
        mid ? fmtNum(mid) : '—',
        back ? fmtNum(back) : '—',
        front ? `${decay >= 0 ? '-' : '+'}${fmtNum(Math.abs(decay))}%` : '—',
        rec.ok ? (truncated ? '被截断' : '完整结束') : '失败',
        rec.ok ? fmtMs(rec.totalMs) : '—',
        rec.ok ? '' : (rec.error ?? '').slice(0, 70),
      ]);
      if (front) segSeries.push({ name: `目标 ${target}`, values: [front, mid, back].map((v) => Math.round(v)) });
      if (rec.ok && target >= outTarget) {
        outTarget = target;
        outTokens = rec.completionTokens;
        outTps = rec.tps;
        outDecay = decay;
        outTruncated = truncated;
      }
      ctx.log(
        `长输出目标 ${target}：${
          rec.ok
            ? `实际 ${rec.completionTokens} tokens，平均 ${fmtNum(rec.tps)} tok/s${
                front ? `，前/中/后段 ${fmtNum(front)}/${fmtNum(mid)}/${fmtNum(back)} tok/s` : ''
              }${truncated ? '，达到 max_tokens 被截断' : ''}`
            : `失败 —— ${(rec.error ?? '').slice(0, 80)}`
        }`,
        rec.ok ? (truncated ? 'warn' : 'info') : 'error',
      );
    }

    if (inputMaxTokens) {
      notes.push(
        `长输入：${inputMaxTokens} tokens 时预填充吞吐 ${fmtNum(inputPrefillTps)} tok/s（预填充吞吐越高，长文档场景首 token 等待越短）。`,
      );
    }
    if (outTokens) {
      notes.push(
        `长输出：目标 ${outTarget} tokens 实际输出 ${outTokens} tokens，平均 ${fmtNum(outTps)} tok/s${
          outDecay > 15
            ? `，后段比前段慢 ${fmtNum(outDecay)}%，长任务后段明显掉速`
            : outDecay > 5
              ? `，后段比前段慢 ${fmtNum(outDecay)}%，衰减可接受`
              : '，全程吞吐稳定'
        }${outTruncated ? '；输出达到 max_tokens 上限被截断，属预期行为' : ''}。`,
      );
    }

    const longTaskSummary: LongTaskSummary = {
      inputMaxTokens,
      inputPrefillTps,
      inputAllOk,
      outputTarget: outTarget,
      outputTokens: outTokens,
      outputTps: outTps,
      outputDecayPct: outDecay,
      truncated: outTruncated,
    };

    const tables: PerfTable[] = [
      {
        title: '长输入预填充',
        columns: ['目标长度', '实际输入 tokens', 'TTFT', '预填充吞吐 tok/s', '总耗时', '结果', '错误'],
        rows: inputRows,
      },
      {
        title: '长输出持续解码',
        columns: [
          '目标输出',
          '实际输出 tokens',
          '平均 tok/s',
          '前段 tok/s',
          '中段 tok/s',
          '后段 tok/s',
          '后段衰减',
          '结束方式',
          '总耗时',
          '错误',
        ],
        rows: outputRows,
      },
    ];

    const charts = [];
    if (inputs.length && prefillValues.some((v) => v > 0)) {
      charts.push({
        title: '长输入预填充吞吐',
        unit: 'tokens/s',
        categories: inputs.map((n) => `≈${n}`),
        series: [{ name: '预填充吞吐', values: prefillValues }],
      });
    }
    if (segSeries.length) {
      charts.push({
        title: '长输出分段吞吐',
        unit: 'tokens/s',
        categories: outputCharts.categories,
        series: outputCharts.series,
      });
    }

    return finish(this, records, startedAt, {
      tables,
      charts,
      notes,
      longTask: longTaskSummary,
      kpis: [
        {
          label: '最长输入',
          value: inputMaxTokens ? `${fmtRate(inputMaxTokens)} tokens` : '—',
          sub: inputMaxTokens ? `预填充 ${fmtNum(inputPrefillTps)} tok/s` : '未成功',
        },
        {
          label: '长输出吞吐',
          value: outTps ? `${fmtNum(outTps)} tok/s` : '—',
          sub: outTokens ? `实际输出 ${outTokens} tokens` : undefined,
        },
        {
          label: '后段衰减',
          value: outTokens ? `${outDecay >= 0 ? '-' : '+'}${fmtNum(Math.abs(outDecay))}%` : '—',
          sub: '后段相对前段的吞吐变化',
        },
        {
          label: '长输入成功率',
          value: inputRows.length
            ? `${inputRows.filter((r) => r[5] === '成功').length}/${inputRows.length}`
            : '—',
          sub: inputAllOk ? '全部成功' : '存在失败或超窗',
        },
      ],
    });
  },
};

/* ------------------------------ 8. 稳定性 ------------------------------ */

const stability: PerfSuiteDef = {
  id: 'stability',
  name: '稳定性与漂移',
  desc: '在固定并发下持续发送请求，观察错误率以及延迟是否随时间劣化。',
  estimate: (p) => p.stabilityRequests,
  async run(ctx) {
    const startedAt = Date.now();
    const records: RequestRecord[] = [];
    const total = ctx.params.stabilityRequests;
    const conc = ctx.params.stabilityConcurrency;
    ctx.log(`稳定性：并发 ${conc}，共 ${total} 个请求`);
    await runPool(total, conc, ctx.signal, async (i) => {
      const rec = await oneRequest(ctx, {
        suiteId: 'stability',
        label: `稳定性 #${i + 1}`,
        concurrency: conc,
        index: i,
        messages: [{ role: 'user', content: `请用一句话解释什么是负载均衡。（编号 ${nonce()}）` }],
        maxTokens: 120,
      });
      records.push(rec);
      if (!rec.ok) ctx.log(`稳定性 #${i + 1} 失败：${rec.error}`, 'warn');
    });

    const ordered = [...records].sort((a, b) => a.startedAt - b.startedAt);
    const slice = Math.max(1, Math.floor(ordered.length / 5));
    const head = ordered.slice(0, slice).filter((r) => r.ok);
    const tail = ordered.slice(-slice).filter((r) => r.ok);
    const avg = (arr: RequestRecord[]) =>
      arr.length ? arr.reduce((a, r) => a + r.totalMs, 0) / arr.length : 0;
    const headAvg = avg(head);
    const tailAvg = avg(tail);
    const drift = headAvg > 0 ? ((tailAvg - headAvg) / headAvg) * 100 : 0;
    const errs = errorBreakdown(records);
    const stat = buildStats(records, (r) => r.totalMs);
    const table: PerfTable = {
      title: '稳定性概览',
      columns: ['请求数', '成功率', '前 20% 平均耗时', '后 20% 平均耗时', '延迟漂移', 'P95 耗时', '主要错误'],
      rows: [
        [
          records.length,
          fmtPct(stat.successRate, 1),
          fmtMs(headAvg),
          fmtMs(tailAvg),
          `${drift >= 0 ? '+' : ''}${fmtNum(drift)}%`,
          fmtMs(stat.p95),
          errs.length ? errs.map((e) => `${e.label}×${e.count}`).join('、') : '无',
        ],
      ],
    };
    const notes: string[] = [];
    if (Math.abs(drift) > 30) {
      notes.push(
        `后段请求平均耗时比前段${drift > 0 ? '增加' : '下降'} ${fmtNum(Math.abs(drift))}%，${
          drift > 0 ? '可能存在排队、限流或服务端负载升高' : '可能是缓存命中或网络状况改善'
        }。`,
      );
    }
    if (errs.length) {
      notes.push(`错误分布：${errs.map((e) => `${e.label} × ${e.count}`).join('，')}。`);
    }
    return finish(this, records, startedAt, { table, notes });
  },
};

/**
 * 上下文×并发探测：覆盖 128K / 256K / 512K / 1M 上下文阶梯，
 * 并发不设固定上限——从起始并发逐级加倍加压，直到成功率或 P95 突破达标线，
 * 探测出每个上下文长度可支撑的最大并发（安全上限仅用于防失控）。
 */
const ctxCapacity: PerfSuiteDef = {
  id: 'ctx-capacity',
  name: '上下文×并发探测',
  desc: '覆盖 128K/256K/512K/1M 上下文阶梯，从起始并发逐级加倍加压（无预设并发上限，仅有防失控安全上限），探测每个上下文长度在达标线内可支撑的最大并发及对应 RPM/TPM。',
  estimate: (p) => {
    const start = Math.max(1, p.ctxProbeStartConcurrency);
    const max = Math.max(start, p.ctxProbeMaxConcurrency);
    const levels = Math.floor(Math.log2(max / start)) + 1;
    return p.ctxProbeLengths.length * Math.max(1, levels) * p.ctxProbeRequestsPerLevel;
  },
  async run(ctx) {
    const startedAt = Date.now();
    const records: RequestRecord[] = [];
    const rows: (string | number)[][] = [];
    const notes: string[] = [];
    const p = ctx.params;

    // 复用上下文探测结论：超过实测上限的长度直接跳过，避免浪费额度
    const probe = ctx.prior?.find((s) => s.id === 'context-probe')?.probe;
    const probeLimit = probe && probe.maxOkTokens > 0 ? probe.maxOkTokens : null;

    let peakTpm = 0;
    let peakTpmLabel = '';
    const perLength: { label: string; maxOk: number }[] = [];

    for (const len of p.ctxProbeLengths) {
      if (ctx.signal.aborted) break;
      const lenLabel = len >= 1024 * 1024 ? `${(len / 1048576).toFixed(len % 1048576 ? 2 : 0)}M` : `${Math.round(len / 1024)}K`;

      if (probeLimit && len > probeLimit) {
        notes.push(`长度 ≈${lenLabel} 超过上下文探测实测上限（${fmtRate(probeLimit)} tokens），跳过该阶梯。`);
        rows.push([`≈${lenLabel}`, '—', '跳过', '—', '—', '—', '超过实测上下文上限']);
        perLength.push({ label: lenLabel, maxOk: 0 });
        continue;
      }

      ctx.log(`上下文×并发探测：构造约 ${lenLabel} tokens 的材料…`);
      const context = buildLongContext(len);
      const messages: ChatMessage[] = [
        {
          role: 'user',
          content: `以下是一段材料：\n\n${context}\n\n请找出文中出现的订单编号，只输出编号本身，不要输出其他内容。`,
        },
      ];

      let level = Math.max(1, p.ctxProbeStartConcurrency);
      const maxLevel = Math.max(level, p.ctxProbeMaxConcurrency);
      let lastOk = 0;
      let lastRpm = 0;
      let lastTpm = 0;
      let actualTokens: number | string = '—';
      let failReason = '';

      while (level <= maxLevel && !ctx.signal.aborted) {
        const levelRecords: RequestRecord[] = [];
        const wallStart = performance.now();
        await runPool(p.ctxProbeRequestsPerLevel, level, ctx.signal, async (i) => {
          const rec = await oneRequest(ctx, {
            suiteId: 'ctx-capacity',
            label: `≈${lenLabel}·并发${level}`,
            concurrency: level,
            index: i,
            messages,
            maxTokens: 64,
            temperature: 0,
          });
          records.push(rec);
          levelRecords.push(rec);
        });
        const wallMs = performance.now() - wallStart;
        const s = buildStats(levelRecords, (r) => r.totalMs);
        const tp = throughputOf(levelRecords, wallMs);
        const firstOk = levelRecords.find((r) => r.ok);
        if (firstOk) actualTokens = firstOk.promptTokens;

        const pass = s.successRate >= p.ctxProbeMinSuccess && s.p95 <= p.ctxProbeSlaMs;
        ctx.log(
          `≈${lenLabel} · 并发 ${level}：成功率 ${s.successRate.toFixed(0)}%，P95 ${fmtMs(s.p95)} → ${pass ? '达标' : '不达标'}`,
          pass ? 'info' : 'warn',
        );

        if (pass) {
          lastOk = level;
          lastRpm = tp.rpm;
          lastTpm = tp.tpm;
          level *= 2;
        } else {
          failReason =
            s.successRate < p.ctxProbeMinSuccess
              ? `成功率 ${s.successRate.toFixed(1)}% < ${p.ctxProbeMinSuccess}%`
              : `P95 ${fmtMs(s.p95)} 超过达标线 ${fmtMs(p.ctxProbeSlaMs)}`;
          break;
        }
      }

      if (lastTpm > peakTpm) {
        peakTpm = lastTpm;
        peakTpmLabel = `≈${lenLabel} · 并发 ${lastOk}`;
      }
      rows.push([
        `≈${lenLabel}`,
        actualTokens,
        lastOk || '不达标',
        lastOk ? Math.round(lastRpm) : '—',
        lastOk ? fmtRate(lastTpm) : '—',
        lastOk ? fmtMs(Math.max(...records.filter((r) => r.concurrency === lastOk && r.label.startsWith(`≈${lenLabel}`)).map((r) => r.totalMs), 0)) : '—',
        failReason || (lastOk >= maxLevel ? '达到安全上限' : ''),
      ]);
      perLength.push({ label: lenLabel, maxOk: lastOk });
      if (lastOk >= maxLevel && !failReason) {
        notes.push(`长度 ≈${lenLabel} 在安全上限 ${maxLevel} 并发下仍达标，实际并发容量可能更高，可调高安全上限继续探测。`);
      }
    }

    const table: PerfTable = {
      title: '各上下文长度探测结果',
      columns: ['目标上下文', '实测 tokens', '最大可用并发', 'RPM', 'TPM', '单请求最大耗时', '受限原因'],
      rows,
    };
    const minOk = perLength.length ? Math.min(...perLength.map((x) => x.maxOk)) : 0;
    const kpis = [
      {
        label: '全局峰值 TPM',
        value: fmtRate(peakTpm),
        sub: peakTpmLabel || undefined,
      },
      {
        label: '最短板的可用并发',
        value: minOk > 0 ? String(minOk) : '不达标',
      },
    ];
    const charts = [
      {
        title: '各上下文长度可支撑的最大并发',
        unit: '并发',
        categories: perLength.map((x) => x.label),
        series: [{ name: '最大可用并发', values: perLength.map((x) => x.maxOk) }],
      },
    ];
    const errs = errorBreakdown(records);
    if (errs.length) {
      notes.push(`错误分布：${errs.map((e) => `${e.label} × ${e.count}`).join('，')}。`);
    }
    notes.push(
      '达标线：成功率 ≥ ' +
        `${p.ctxProbeMinSuccess}% 且 P95 ≤ ${fmtMs(p.ctxProbeSlaMs)}；并发从 ${p.ctxProbeStartConcurrency} 起逐级加倍，未预设上限（安全上限 ${p.ctxProbeMaxConcurrency}）。超长上下文探测 token 消耗很大，请留意额度。`,
    );
    return finish(this, records, startedAt, { table, kpis, charts, notes });
  },
};

/* ============================== QPS 定额压测（双场景） ============================== */

function sleepMs(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

interface QpsPhaseResult {
  records: RequestRecord[];
  sent: number;
  wallMs: number;
}

/**
 * 开环（open-loop）发压：按发送时刻表以固定 QPS 派发请求，
 * 不等待响应即继续发送（在途数受 maxInFlight 保护），结束后排空全部在途请求。
 */
async function dispatchPhase(
  ctx: PerfSuiteContext,
  o: {
    phaseId: string;
    phaseName: string;
    qps: number;
    durationMs: number;
    maxInFlight: number;
    maxTokens: number;
    makeMessages: (i: number) => ChatMessage[];
    /** 到达分布：uniform 固定间隔；poisson 指数间隔（模拟真实流量的突发抖动） */
    arrival?: 'uniform' | 'poisson';
  },
): Promise<QpsPhaseResult> {
  const records: RequestRecord[] = [];
  const meanGap = 1000 / o.qps;
  // 均匀分布：固定间隔；泊松到达：指数分布间隔（均值 = meanGap），模拟真实流量的突发
  const nextGap =
    o.arrival === 'poisson' ? () => -Math.log(1 - Math.random()) * meanGap : () => meanGap;
  const start = performance.now();
  const endAt = start + o.durationMs;
  const inflight = new Set<Promise<void>>();
  let sent = 0;
  let nextAt = start; // 第一个请求立即发送
  while (performance.now() < endAt && !ctx.signal.aborted) {
    const waitMs = nextAt - performance.now();
    if (waitMs > 0) await sleepMs(waitMs);
    if (performance.now() >= endAt) break;
    if (inflight.size >= o.maxInFlight) {
      await Promise.race([...inflight]);
      continue;
    }
    const i = sent++;
    nextAt += nextGap(); // 排定下一个请求的发送时刻
    const p = oneRequest(ctx, {
      suiteId: 'qps-bench',
      label: `${o.phaseName}#${i}`,
      concurrency: inflight.size + 1,
      index: i,
      messages: o.makeMessages(i),
      maxTokens: o.maxTokens,
      profileId: o.phaseId,
      profileName: o.phaseName,
    })
      .then((rec) => {
        records.push(rec);
        inflight.delete(p);
      })
      .catch(() => {
        inflight.delete(p);
      });
    inflight.add(p);
  }
  // 排空：等待全部在途请求响应结束（TPM 包含收尾，不含预热）
  await Promise.all([...inflight]);
  return { records, sent, wallMs: performance.now() - start };
}

/**
 * QPS 定额压测（双场景）：参照 Kimi 专用压测模型。
 * 半速 QPS 预热并等待全部响应完成（不计正式统计）→ 有缓存（重复前缀）正式发压 →
 * 串行无缓存（唯一前缀）短时发压。TPM 从正式请求开始算到最后响应结束。
 */
const qpsBench: PerfSuiteDef = {
  id: 'qps-bench',
  name: 'QPS 定额压测（双场景）',
  desc: '开环 QPS 发压：半速预热排空后，有缓存（重复前缀）与无缓存（唯一前缀）两组场景独立展示。TPM 从正式请求开始算到最后响应结束（含收尾、不含预热）；正文为空仅警告不判失败。',
  estimate: (p) =>
    Math.ceil((p.qpsTarget / 2) * p.qpsWarmupSec + p.qpsTarget * (p.qpsDurationSec + p.qpsNoCacheDurationSec)),
  async run(ctx) {
    const startedAt = Date.now();
    const notes: string[] = [];
    const p = ctx.params;

    // 预热阶段（半速 QPS，不计正式统计，结束后排空）
    const warmupQps = p.qpsTarget / 2;
    let warmup: QpsPhaseResult | null = null;
    if (p.qpsWarmupSec > 0) {
      ctx.log(`QPS 定额压测：预热中（${warmupQps} QPS × ${p.qpsWarmupSec}s，不计正式统计）…`);
      const warmupContext = buildLongContext(p.qpsInputTokens);
      warmup = await dispatchPhase(ctx, {
        phaseId: 'warmup',
        phaseName: '预热',
        qps: warmupQps,
        durationMs: p.qpsWarmupSec * 1000,
        maxInFlight: p.qpsMaxInFlight,
        maxTokens: p.qpsOutputTokens,
        makeMessages: () => [
          { role: 'user', content: `以下是一段材料：\n\n${warmupContext}\n\n请找出文中出现的订单编号，只输出编号本身。` },
        ],
      });
      notes.push(`预热 ${warmup.sent} 个请求（半速 ${warmupQps} QPS × ${p.qpsWarmupSec}s）已全部排空，不计正式统计。`);
    }

    // 有缓存场景：完全相同的请求内容，重复前缀命中缓存
    const cachedContext = buildLongContext(p.qpsInputTokens);

    // 视频（图片）混入：仅 OpenAI 协议且占比 >0 时混入有缓存组；渲染失败或协议不支持时强制 0%
    let videoPct = 0;
    let imageDataUrl: string | null = null;
    if (p.qpsVideoPct > 0 && ctx.cfg.format === 'openai') {
      try {
        imageDataUrl = await renderVisionFixture(128, 128);
        videoPct = p.qpsVideoPct;
      } catch {
        notes.push('图片夹具在当前环境无法渲染（非浏览器环境），视频占比强制为 0%。');
      }
    } else if (p.qpsVideoPct > 0) {
      notes.push('当前协议/渠道不支持图片输入，视频占比强制为 0%。');
    }

    ctx.log(`QPS 定额压测：有缓存场景正式发压（${p.qpsTarget} QPS × ${p.qpsDurationSec}s）…`);
    const cached = await dispatchPhase(ctx, {
      phaseId: 'cached',
      phaseName: '有缓存',
      qps: p.qpsTarget,
      durationMs: p.qpsDurationSec * 1000,
      maxInFlight: p.qpsMaxInFlight,
      maxTokens: p.qpsOutputTokens,
      arrival: p.qpsArrival,
      makeMessages: (i) => {
        const parts: Record<string, unknown>[] = [];
        if (imageDataUrl && videoPct > 0 && i % Math.max(1, Math.round(100 / videoPct)) === 0) {
          parts.push({ type: 'image_url', image_url: { url: imageDataUrl } });
        }
        parts.push({
          type: 'text',
          text: `以下是一段材料：\n\n${cachedContext}\n\n请找出文中出现的订单编号，只输出编号本身。`,
        });
        // ChatMessage.content 类型为 string，OpenAI parts 数组在运行时透传给客户端序列化
        return [{ role: 'user', content: parts as unknown as string }];
      },
    });

    // 无缓存场景：每个请求带唯一前缀破坏缓存命中，不预热
    const nocacheContext = buildLongContext(p.qpsInputTokens);
    ctx.log(`QPS 定额压测：无缓存场景短时发压（${p.qpsTarget} QPS × ${p.qpsNoCacheDurationSec}s，不预热）…`);
    const nocache = await dispatchPhase(ctx, {
      phaseId: 'nocache',
      phaseName: '无缓存',
      qps: p.qpsTarget,
      durationMs: p.qpsNoCacheDurationSec * 1000,
      maxInFlight: p.qpsMaxInFlight,
      maxTokens: p.qpsOutputTokens,
      arrival: p.qpsArrival,
      makeMessages: (i) => [
        {
          role: 'user',
          content: `【唯一批次 ${nonce()}-${i}】\n\n以下是一段材料：\n\n${nocacheContext}\n\n请找出文中出现的订单编号，只输出编号本身。`,
        },
      ],
    });

    // 汇总（正式记录 = 有缓存 + 无缓存，预热不进入统计）
    if (p.qpsArrival === 'poisson') {
      notes.push('到达模式：泊松分布（指数间隔），模拟真实流量的突发抖动；均匀模式为固定间隔。');
    }
    const records = [...cached.records, ...nocache.records];
    const phaseRows: (string | number)[][] = [];
    const summarize = (phase: QpsPhaseResult, name: string) => {
      const ok = phase.records.filter((r) => r.ok);
      const emptyWarn = ok.filter((r) => !r.content.trim() && !r.reasoning.trim()).length;
      const s = buildStats(phase.records, (r) => r.totalMs);
      const itl = buildStats(phase.records, (r) => r.itlMs);
      const tp = throughputOf(phase.records, phase.wallMs);
      const actualQps = phase.wallMs > 0 ? phase.sent / (phase.wallMs / 1000) : 0;
      return { s, itl, tp, emptyWarn, actualQps, name };
    };
    const cachedS = summarize(cached, '有缓存');
    const nocacheS = summarize(nocache, '无缓存');
    const floor = p.qpsStandardTpm > 0 ? p.qpsStandardTpm * 0.5 : null;
    const verdict = (tpm: number) =>
      floor == null ? '未判定' : tpm >= floor ? '达标' : '低于下限';
    for (const x of [cachedS, nocacheS]) {
      phaseRows.push([
        x.name,
        `${x.s.ok}/${x.s.count}`,
        fmtPct(x.s.successRate, 0),
        x.emptyWarn,
        fmtNum(x.actualQps),
        fmtRate(x.tp.tpm),
        fmtMs(x.s.p95),
        x.itl.ok ? fmtMs(x.itl.p50) : '—',
        verdict(x.tp.tpm),
      ]);
    }
    const table: PerfTable = {
      title: '双场景压测结果（TPM 含收尾、不含预热）',
      columns: ['场景', '成功/发起', '成功率', '空响应警告', '实测 QPS', 'TPM', 'P95', 'ITL P50', '判定'],
      rows: phaseRows,
    };
    const kpis = [
      { label: '有缓存 TPM', value: fmtRate(cachedS.tp.tpm), sub: `实测 ${fmtNum(cachedS.actualQps)} QPS` },
      { label: '无缓存 TPM', value: fmtRate(nocacheS.tp.tpm), sub: `实测 ${fmtNum(nocacheS.actualQps)} QPS` },
      {
        label: '低档容量验收下限',
        value: floor == null ? '未设定标准' : fmtRate(floor),
        sub: floor == null ? '在参数中填写该型号标准 TPM 后判定' : `标准的 50%（标准 ${fmtRate(p.qpsStandardTpm)}）`,
      },
      { label: '预热请求（不计统计）', value: String(warmup?.sent ?? 0) },
    ];
    const charts = [
      {
        title: '双场景 TPM 对比',
        unit: 'TPM',
        categories: ['有缓存', '无缓存'],
        series: [
          { name: '实测 TPM', values: [cachedS.tp.tpm, nocacheS.tp.tpm] },
          ...(floor != null ? [{ name: '验收下限（50% 标准）', values: [floor, floor] }] : []),
        ],
      },
    ];

    const totalEmpty = cachedS.emptyWarn + nocacheS.emptyWarn;
    if (totalEmpty > 0) {
      notes.push(`有 ${totalEmpty} 个成功响应正文与思考均为空，按规则仅警告不判失败；已检查 HTTP 状态与响应完整性。`);
    }
    notes.push(
      `无缓存场景为 ${p.qpsNoCacheDurationSec}s 短时压测，结果包含收尾，不等同于一分钟持续容量验证，不按时长减半 TPM 标准。`,
    );
    if (floor != null && (cachedS.tp.tpm < floor || nocacheS.tp.tpm < floor)) {
      notes.push('存在场景低于低档容量验收下限（标准 TPM 的 50%）；本档通过不能替代 20 QPS 正式准入。');
    }
    const errs = errorBreakdown(records);
    if (errs.length) {
      notes.push(`错误分布：${errs.map((e) => `${e.label} × ${e.count}`).join('，')}。`);
    }
    return finish(this, records, startedAt, { table, kpis, charts, notes });
  },
};

export const PERF_SUITES: PerfSuiteDef[] = [
  baseline,
  concurrency,
  capacity,
  longOutput,
  longContext,
  contextProbe,
  ctxCapacity,
  qpsBench,
  longTask,
  stability,
];

export function totalEstimatedRequests(params: PerfParams, suiteIds: string[]): number {
  return PERF_SUITES.filter((s) => suiteIds.includes(s.id)).reduce(
    (sum, s) => sum + s.estimate(params),
    0,
  );
}
