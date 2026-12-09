// 测试执行器：功能用例运行、裁判模型打分、性能套件调度

import { chat, maskKey } from '../lib/client';
import type {
  ChatMessage,
  EndpointConfig,
  FuncCase,
  FuncParams,
  FuncResult,
  LogLevel,
  PerfParams,
  PerfSuiteResult,
  Report,
  ScoreBreakdown,
  ScoreContext,
  ToolCall,
} from '../types';
import { casePrompt, localizeCase } from './funcCases';
import { PERF_SUITES } from './perfSuites';
import { buildFindings, computeScore } from '../lib/scoring';
import { sloOf } from '../lib/stats';
import type { KvvParams, KvvSuiteResult } from '../kvv/suites';
import type { AccParams, AccuracyRow, AccSuiteResult } from '../acceptance/suites';
import { DEFAULT_STANDARD } from '../lib/standard';
import type { ScoreStandard } from '../lib/standard';

export const APP_VERSION = '1.0.0';

export interface FuncRunContext {
  cfg: EndpointConfig;
  params: FuncParams;
  signal: AbortSignal;
  log: (msg: string, level?: LogLevel) => void;
  onResult?: (r: FuncResult, done: number, total: number) => void;
}

function errText(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}

async function judgeScore(
  c: FuncCase,
  output: string,
  ctx: FuncRunContext,
): Promise<{ score: number; reason: string } | null> {
  if (!c.judge) return null;
  const judgeCfg: EndpointConfig = {
    ...ctx.cfg,
    model: ctx.params.judgeModel.trim() || ctx.cfg.model,
    temperature: 0,
  };
  const prompt = [
    '你是一名严格、公正的评测裁判。请根据评分标准对「模型输出」打分。',
    `评分标准：${c.judge.rubric}`,
    `原始任务：${casePrompt(c).slice(0, 1500)}`,
    `模型输出：\n"""\n${output.slice(0, 3000)}\n"""`,
    '请只输出 JSON，格式为：{"score": 0到10的整数, "reason": "一句话理由"}',
  ].join('\n\n');
  const r = await chat(judgeCfg, {
    messages: [{ role: 'user', content: prompt }],
    maxTokens: 200,
    temperature: 0,
    stream: false,
    signal: ctx.signal,
  });
  if (!r.ok) return { score: -1, reason: r.error || '裁判模型调用失败' };
  const m = r.content.match(/\{[\s\S]*\}/);
  if (!m) return { score: -1, reason: '裁判模型未返回 JSON' };
  try {
    const json = JSON.parse(m[0]);
    const s = Number(json.score);
    if (!Number.isFinite(s)) return { score: -1, reason: '裁判模型分数无效' };
    return { score: Math.max(0, Math.min(10, s)), reason: String(json.reason ?? '').slice(0, 120) };
  } catch {
    return { score: -1, reason: '裁判模型 JSON 解析失败' };
  }
}

export async function runFuncCase(rawCase: FuncCase, ctx: FuncRunContext): Promise<FuncResult> {
  // 按界面语言本地化用例（题目/名称/描述），scorer 内部用 isEn() 切换断言期望
  const c = localizeCase(rawCase);
  const cfg = ctx.cfg;
  const result: FuncResult = {
    caseId: c.id,
    name: c.name,
    category: c.category,
    desc: c.desc,
    weight: c.weight,
    prompt: casePrompt(c),
    ok: false,
    outputs: [],
    reasoning: '',
    toolCalls: [],
    ttftMs: null,
    totalMs: 0,
    completionTokens: 0,
    score: 0,
    passed: false,
    detail: '',
    checks: [],
  };

  const messages: ChatMessage[] = [];
  if (c.system) messages.push({ role: 'system', content: c.system });
  const outputs: string[] = [];
  let toolCalls: ToolCall[] = [];
  let ttft: number | null = null;
  let totalMs = 0;
  let completionTokens = 0;
  let reasoning = '';
  let finishReason = '';
  let chunkCount = 0;
  let streamed = false;

  try {
    const stream = c.stream ?? false;
    if (c.turns?.length) {
      for (const turn of c.turns) {
        messages.push({ role: 'user', content: turn });
        const r = await chat(cfg, {
          messages,
          stream,
          maxTokens: c.maxTokens,
          temperature: c.temperature,
          signal: ctx.signal,
        });
        totalMs += r.totalMs;
        if (!r.ok) {
          result.error = r.error;
          result.totalMs = totalMs;
          result.detail = `请求失败：${r.error}`;
          return result;
        }
        outputs.push(r.content);
        messages.push({ role: 'assistant', content: r.content });
        ttft = ttft ?? r.ttftMs;
        completionTokens += r.completionTokens;
        reasoning += r.reasoning;
        finishReason = r.finishReason;
        chunkCount += r.chunkCount;
        streamed = streamed || r.streamed;
      }
    } else {
      const prompt = c.makePrompt ? c.makePrompt() : (c.prompt ?? '');
      messages.push({ role: 'user', content: prompt });
      const r = await chat(cfg, {
        messages,
        stream,
        maxTokens: c.maxTokens,
        temperature: c.temperature,
        tools: c.tools,
        signal: ctx.signal,
      });
      totalMs = r.totalMs;
      if (!r.ok) {
        result.error = r.error;
        result.totalMs = totalMs;
        result.detail = `请求失败：${r.error}`;
        return result;
      }
      outputs.push(r.content);
      toolCalls = r.toolCalls;
      messages.push({
        role: 'assistant',
        content: r.content,
        tool_calls: r.toolCalls.length ? r.toolCalls : undefined,
      });
      ttft = r.ttftMs;
      completionTokens = r.completionTokens;
      reasoning = r.reasoning;
      finishReason = r.finishReason;
      chunkCount = r.chunkCount;
      streamed = r.streamed;
    }

    result.ok = true;
    result.outputs = outputs;
    result.reasoning = reasoning;
    result.toolCalls = toolCalls;
    result.ttftMs = ttft;
    result.totalMs = totalMs;
    result.completionTokens = completionTokens;

    const sctx: ScoreContext = {
      outputs,
      content: outputs[outputs.length - 1] ?? '',
      reasoning,
      toolCalls,
      messages,
      cfg,
      signal: ctx.signal,
      meta: { streamed, chunkCount, ttftMs: ttft, totalMs, finishReason },
    };
    const scored = await c.scorer(sctx);
    result.checks = scored.checks;
    result.score = scored.score;
    result.passed = scored.passed;
    result.detail = scored.detail;

    if (ctx.params.useJudge && c.judge && !ctx.signal.aborted) {
      const j = await judgeScore(c, outputs[outputs.length - 1] ?? '', ctx);
      if (j && j.score >= 0) {
        const blended = scored.score * 0.6 + (j.score / 10) * 0.4;
        result.checks = [
          ...scored.checks,
          { label: `裁判模型评分 ${j.score}/10`, ok: j.score >= 6, got: j.reason },
        ];
        result.judgeNote = `${j.score}/10：${j.reason}`;
        result.score = blended;
        result.passed = blended >= 0.8;
        result.detail = `${scored.detail}；裁判 ${j.score}/10`;
      } else if (j) {
        result.judgeNote = `裁判打分失败：${j.reason}`;
      }
    }
    return result;
  } catch (e) {
    result.error = errText(e);
    result.detail = `执行异常：${result.error}`;
    return result;
  }
}

export async function runFuncCases(
  cases: FuncCase[],
  ctx: FuncRunContext,
): Promise<FuncResult[]> {
  const results: FuncResult[] = new Array(cases.length);
  let done = 0;
  const parallel = Math.max(1, Math.min(ctx.params.parallel || 1, 6));
  let next = 0;

  const worker = async () => {
    for (;;) {
      if (ctx.signal.aborted) return;
      const i = next++;
      if (i >= cases.length) return;
      const c = cases[i];
      const lc = localizeCase(c);
      ctx.log(`功能测试：${lc.name}（${lc.category}）`);
      const r = await runFuncCase(c, ctx);
      results[i] = r;
      done++;
      ctx.onResult?.(r, done, cases.length);
      ctx.log(
        `${lc.name}：${r.ok ? `得分 ${(r.score * 100).toFixed(0)}% —— ${r.detail}` : `失败 —— ${r.error}`}`,
        !r.ok ? 'error' : r.passed ? 'success' : 'warn',
      );
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, cases.length) }, worker));
  return results.filter(Boolean);
}

export async function runPerfSuites(
  suiteIds: string[],
  ctx: {
    cfg: EndpointConfig;
    params: PerfParams;
    signal: AbortSignal;
    record: (r: PerfSuiteResult['records'][number]) => void;
    log: (msg: string, level?: LogLevel) => void;
    onSuite?: (s: PerfSuiteResult, index: number, total: number) => void;
  },
): Promise<PerfSuiteResult[]> {
  const defs = PERF_SUITES.filter((s) => suiteIds.includes(s.id));
  const out: PerfSuiteResult[] = [];
  for (let i = 0; i < defs.length; i++) {
    if (ctx.signal.aborted) break;
    const def = defs[i];
    ctx.log(`▶ 开始性能套件：${def.name}`, 'info');
    const started = Date.now();
    const suite = await def.run({
      cfg: ctx.cfg,
      params: ctx.params,
      signal: ctx.signal,
      record: ctx.record,
      log: ctx.log,
      prior: out,
    });
    if (ctx.signal.aborted) {
      suite.notes = [...suite.notes, '测试被手动中止，以上为已完成部分的数据。'];
    }
    // 统一计算 SLO 达标率（goodput）：流式按 TTFT+ITL 判定，非流式按端到端耗时判定
    const slo = sloOf(suite.records, ctx.params.sloTtftMs, ctx.params.sloItlMs);
    if (slo) suite.slo = slo;
    out.push(suite);
    ctx.onSuite?.(suite, i + 1, defs.length);
    ctx.log(
      `✔ ${def.name} 完成，用时 ${((Date.now() - started) / 1000).toFixed(1)}s，成功率 ${suite.total.successRate.toFixed(0)}%`,
      suite.total.successRate >= 95 ? 'success' : 'warn',
    );
  }
  return out;
}

export function buildReport(input: {
  cfg: EndpointConfig;
  perfParams: PerfParams;
  funcParams: FuncParams;
  suites: PerfSuiteResult[];
  funcResults: FuncResult[];
  kvvParams?: KvvParams;
  kvvSuites?: KvvSuiteResult[];
  accParams?: AccParams;
  accSuites?: AccSuiteResult[];
  accuracyRows?: AccuracyRow[];
  accuracyTolerancePct?: number;
  standard?: ScoreStandard;
  durationMs: number;
}): Report {
  const { cfg } = input;
  const standard = input.standard ?? DEFAULT_STANDARD;
  const score: ScoreBreakdown = computeScore(input.suites, input.funcResults, standard);
  const kvvSuites = input.kvvSuites ?? [];
  const accSuites = input.accSuites ?? [];
  return {
    id: `rep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
    durationMs: input.durationMs,
    endpoint: {
      baseUrl: cfg.baseUrl,
      model: cfg.model,
      format: cfg.format,
      maskedKey: maskKey(cfg.apiKey),
      temperature: cfg.temperature,
      maxTokens: cfg.maxTokens,
      timeoutMs: cfg.timeoutMs,
      stream: cfg.stream,
    },
    perf: { params: input.perfParams, suites: input.suites },
    func: { params: input.funcParams, results: input.funcResults },
    kvv:
      kvvSuites.length && input.kvvParams
        ? { params: input.kvvParams, suites: kvvSuites }
        : undefined,
    acceptance:
      accSuites.length && input.accParams
        ? {
            params: input.accParams,
            suites: accSuites,
            accuracy: input.accuracyRows ?? [],
            accuracyTolerancePct: input.accuracyTolerancePct ?? 4,
          }
        : undefined,
    standardVersion: standard.version,
    score,
    findings: buildFindings(input.suites, input.funcResults, score, kvvSuites, accSuites),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    appVersion: APP_VERSION,
  };
}
