import type { EndpointConfig, FuncParams, PerfParams, Report } from '../types';
import type { KvvParams } from '../kvv/suites';
import { DEFAULT_ACC_PARAMS, defaultAccuracyRows } from '../acceptance/suites';
import type { AccParams, AccuracyRow } from '../acceptance/suites';
import { DEFAULT_STANDARD, validateStandard } from './standard';
import type { ScoreStandard } from './standard';

const PREFIX = 'llmbench.v1.';

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (parsed == null || typeof parsed !== 'object') return fallback;
    return { ...(fallback as object), ...parsed } as T;
  } catch {
    return fallback;
  }
}

function saveJSON(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const DEFAULT_CONFIG: EndpointConfig = {
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  // 默认为空：等 /models 拉取成功后展示可选模型，或用户手动填写
  model: '',
  format: 'openai',
  timeoutMs: 120000,
  temperature: 0.2,
  maxTokens: 1024,
  extraHeaders: '',
  useProxy: false,
  proxyUrl: 'http://127.0.0.1:8787/',
  stream: true,
  reasoningMode: false,
  thinkingStyle: 'none',
  thinkingDefault: false,
};

export const DEFAULT_PERF_PARAMS: PerfParams = {
  warmup: true,
  baselineCount: 5,
  concurrencyLevels: [1, 2, 4, 8],
  requestsPerLevel: 8,
  longOutputTokens: 512,
  longOutputCount: 2,
  contextLengths: [2000, 8000, 16000],
  stabilityRequests: 30,
  stabilityConcurrency: 4,
  capacityProfiles: ['short', 'balanced', 'long-input', 'long-output'],
  capacityLevels: [1, 2, 4, 8],
  capacityRequestsPerLevel: 6,
  capacitySlaMs: 15000,
  capacityMinSuccess: 95,
  probeStart: 8000,
  probeMax: 256000,
  probeBisect: 3,
  longTaskInputs: [16000, 32000, 64000],
  longTaskOutputs: [4096, 8192],
  // 覆盖 128K / 256K / 512K / 1M 上下文；并发不设固定上限，从 1 逐级加倍探测（32 为防失控安全值）
  ctxProbeLengths: [128000, 256000, 512000, 1024000],
  ctxProbeStartConcurrency: 1,
  ctxProbeMaxConcurrency: 32,
  ctxProbeRequestsPerLevel: 2,
  ctxProbeSlaMs: 30000,
  ctxProbeMinSuccess: 95,
  // QPS 定额压测（双场景）：64K 输入 + 128 tokens 生成预算（含思考），10 QPS，在途 500
  qpsTarget: 10,
  qpsInputTokens: 64000,
  qpsOutputTokens: 128,
  qpsWarmupSec: 10,
  qpsDurationSec: 60,
  qpsNoCacheDurationSec: 30,
  qpsMaxInFlight: 500,
  qpsStandardTpm: 0,
  qpsVideoPct: 0,
  qpsArrival: 'uniform',
  sloTtftMs: 2000,
  sloItlMs: 100,
};

export const DEFAULT_FUNC_PARAMS: FuncParams = {
  useJudge: false,
  judgeModel: '',
  parallel: 1,
  onlyCategories: [],
};

export const DEFAULT_KVV_PARAMS: KvvParams = {
  thinkMode: 'kimi',
  tokenParam: 'max_tokens',
  enableThinkingEffort: true,
  schemaThinking: false,
  schemaMaxCases: 12,
  schemaBothModes: true,
  schemaMaxTokens: 2048,
  tokenMaxCases: 10,
  tokenIncludeVision: false,
  featuresNegative: true,
};

export interface Preset {
  label: string;
  baseUrl: string;
  model: string;
  format: 'openai' | 'anthropic';
  hint?: string;
}

export const PRESETS: Preset[] = [
  { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', format: 'openai' },
  { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', format: 'openai' },
  { label: '阿里云百炼', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', format: 'openai' },
  { label: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash', format: 'openai' },
  { label: 'Moonshot', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k', format: 'openai' },
  { label: '硅基流动', baseUrl: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-7B-Instruct', format: 'openai' },
  { label: '火山方舟', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', model: 'doubao-1-5-pro-32k-250115', format: 'openai' },
  { label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', format: 'openai' },
  { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini', format: 'openai' },
  { label: 'Ollama 本地', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:7b', format: 'openai', hint: '需设置 OLLAMA_ORIGINS=*' },
  { label: 'Anthropic', baseUrl: 'https://api.anthropic.com/v1', model: 'claude-sonnet-4-5', format: 'anthropic' },
];

export function loadConfig(): EndpointConfig {
  return loadJSON<EndpointConfig>('config', DEFAULT_CONFIG);
}

export function saveConfig(cfg: EndpointConfig, persistKey: boolean): void {
  const toSave = { ...cfg, apiKey: persistKey ? cfg.apiKey : '' };
  saveJSON('config', toSave);
}

export function loadPerfParams(): PerfParams {
  const p = loadJSON<PerfParams>('perf', DEFAULT_PERF_PARAMS);
  if (!Array.isArray(p.concurrencyLevels) || !p.concurrencyLevels.length) {
    p.concurrencyLevels = DEFAULT_PERF_PARAMS.concurrencyLevels;
  }
  if (!Array.isArray(p.contextLengths)) p.contextLengths = DEFAULT_PERF_PARAMS.contextLengths;
  if (!Array.isArray(p.capacityProfiles)) {
    p.capacityProfiles = DEFAULT_PERF_PARAMS.capacityProfiles;
  }
  if (!Array.isArray(p.capacityLevels) || !p.capacityLevels.length) {
    p.capacityLevels = DEFAULT_PERF_PARAMS.capacityLevels;
  }
  if (!Number.isFinite(p.capacityRequestsPerLevel) || p.capacityRequestsPerLevel < 1) {
    p.capacityRequestsPerLevel = DEFAULT_PERF_PARAMS.capacityRequestsPerLevel;
  }
  if (!Number.isFinite(p.capacitySlaMs) || p.capacitySlaMs < 500) {
    p.capacitySlaMs = DEFAULT_PERF_PARAMS.capacitySlaMs;
  }
  if (!Number.isFinite(p.capacityMinSuccess) || p.capacityMinSuccess <= 0) {
    p.capacityMinSuccess = DEFAULT_PERF_PARAMS.capacityMinSuccess;
  }
  if (!Number.isFinite(p.probeStart) || p.probeStart < 1000) {
    p.probeStart = DEFAULT_PERF_PARAMS.probeStart;
  }
  if (!Number.isFinite(p.probeMax) || p.probeMax < p.probeStart) {
    p.probeMax = DEFAULT_PERF_PARAMS.probeMax;
  }
  if (!Number.isFinite(p.probeBisect) || p.probeBisect < 0) {
    p.probeBisect = DEFAULT_PERF_PARAMS.probeBisect;
  }
  if (!Array.isArray(p.longTaskInputs)) p.longTaskInputs = DEFAULT_PERF_PARAMS.longTaskInputs;
  if (!Array.isArray(p.longTaskOutputs)) p.longTaskOutputs = DEFAULT_PERF_PARAMS.longTaskOutputs;
  if (!Array.isArray(p.ctxProbeLengths) || !p.ctxProbeLengths.length) {
    p.ctxProbeLengths = DEFAULT_PERF_PARAMS.ctxProbeLengths;
  }
  if (!Number.isFinite(p.ctxProbeStartConcurrency) || p.ctxProbeStartConcurrency < 1) {
    p.ctxProbeStartConcurrency = DEFAULT_PERF_PARAMS.ctxProbeStartConcurrency;
  }
  if (
    !Number.isFinite(p.ctxProbeMaxConcurrency) ||
    p.ctxProbeMaxConcurrency < p.ctxProbeStartConcurrency
  ) {
    p.ctxProbeMaxConcurrency = DEFAULT_PERF_PARAMS.ctxProbeMaxConcurrency;
  }
  if (!Number.isFinite(p.ctxProbeRequestsPerLevel) || p.ctxProbeRequestsPerLevel < 1) {
    p.ctxProbeRequestsPerLevel = DEFAULT_PERF_PARAMS.ctxProbeRequestsPerLevel;
  }
  if (!Number.isFinite(p.ctxProbeSlaMs) || p.ctxProbeSlaMs < 1000) {
    p.ctxProbeSlaMs = DEFAULT_PERF_PARAMS.ctxProbeSlaMs;
  }
  if (!Number.isFinite(p.ctxProbeMinSuccess) || p.ctxProbeMinSuccess <= 0) {
    p.ctxProbeMinSuccess = DEFAULT_PERF_PARAMS.ctxProbeMinSuccess;
  }
  if (!Number.isFinite(p.qpsTarget) || p.qpsTarget < 0.1) {
    p.qpsTarget = DEFAULT_PERF_PARAMS.qpsTarget;
  }
  if (!Number.isFinite(p.qpsInputTokens) || p.qpsInputTokens < 100) {
    p.qpsInputTokens = DEFAULT_PERF_PARAMS.qpsInputTokens;
  }
  if (!Number.isFinite(p.qpsOutputTokens) || p.qpsOutputTokens < 1) {
    p.qpsOutputTokens = DEFAULT_PERF_PARAMS.qpsOutputTokens;
  }
  if (!Number.isFinite(p.qpsWarmupSec) || p.qpsWarmupSec < 0) {
    p.qpsWarmupSec = DEFAULT_PERF_PARAMS.qpsWarmupSec;
  }
  if (!Number.isFinite(p.qpsDurationSec) || p.qpsDurationSec < 1) {
    p.qpsDurationSec = DEFAULT_PERF_PARAMS.qpsDurationSec;
  }
  if (!Number.isFinite(p.qpsNoCacheDurationSec) || p.qpsNoCacheDurationSec < 0) {
    p.qpsNoCacheDurationSec = DEFAULT_PERF_PARAMS.qpsNoCacheDurationSec;
  }
  if (!Number.isFinite(p.qpsMaxInFlight) || p.qpsMaxInFlight < 1) {
    p.qpsMaxInFlight = DEFAULT_PERF_PARAMS.qpsMaxInFlight;
  }
  if (!Number.isFinite(p.qpsStandardTpm) || p.qpsStandardTpm < 0) {
    p.qpsStandardTpm = DEFAULT_PERF_PARAMS.qpsStandardTpm;
  }
  if (!Number.isFinite(p.qpsVideoPct) || p.qpsVideoPct < 0 || p.qpsVideoPct > 100) {
    p.qpsVideoPct = DEFAULT_PERF_PARAMS.qpsVideoPct;
  }
  if (!Number.isFinite(p.sloTtftMs) || p.sloTtftMs <= 0) {
    p.sloTtftMs = DEFAULT_PERF_PARAMS.sloTtftMs;
  }
  if (p.qpsArrival !== 'uniform' && p.qpsArrival !== 'poisson') {
    p.qpsArrival = DEFAULT_PERF_PARAMS.qpsArrival;
  }
  if (!Number.isFinite(p.sloItlMs) || p.sloItlMs <= 0) {
    p.sloItlMs = DEFAULT_PERF_PARAMS.sloItlMs;
  }
  return p;
}

export function savePerfParams(p: PerfParams): void {
  saveJSON('perf', p);
}

export function loadFuncParams(): FuncParams {
  const p = loadJSON<FuncParams>('func', DEFAULT_FUNC_PARAMS);
  if (!Array.isArray(p.onlyCategories)) p.onlyCategories = [];
  return p;
}

export function saveFuncParams(p: FuncParams): void {
  saveJSON('func', p);
}

export function loadKvvParams(): KvvParams {
  const p = loadJSON<KvvParams>('kvv', DEFAULT_KVV_PARAMS);
  if (p.thinkMode !== 'kimi' && p.thinkMode !== 'opensource') {
    p.thinkMode = DEFAULT_KVV_PARAMS.thinkMode;
  }
  if (p.tokenParam !== 'max_tokens' && p.tokenParam !== 'max_completion_tokens') {
    p.tokenParam = DEFAULT_KVV_PARAMS.tokenParam;
  }
  for (const k of ['schemaMaxCases', 'schemaMaxTokens', 'tokenMaxCases'] as const) {
    if (!Number.isFinite(p[k]) || p[k] < 1) p[k] = DEFAULT_KVV_PARAMS[k];
  }
  return p;
}

export function saveKvvParams(p: KvvParams): void {
  saveJSON('kvv', p);
}

export function loadAccParams(): AccParams {
  const p = loadJSON<AccParams>('acc', DEFAULT_ACC_PARAMS);
  if (!['auto', 'standard', 'kimi'].includes(p.thinkingStyle)) {
    p.thinkingStyle = DEFAULT_ACC_PARAMS.thinkingStyle;
  }
  if (typeof p.webSearchBody !== 'string') p.webSearchBody = '';
  if (!Number.isFinite(p.oversizeImagePx) || p.oversizeImagePx < 512 || p.oversizeImagePx > 4096) {
    p.oversizeImagePx = DEFAULT_ACC_PARAMS.oversizeImagePx;
  }
  return p;
}

export function saveAccParams(p: AccParams): void {
  saveJSON('acc', p);
}

/** 效果验收对照表（官方结果 vs 供应商实测，百分数） */
export function loadAccuracyRows(): AccuracyRow[] {
  try {
    const raw = localStorage.getItem(PREFIX + 'accuracy');
    if (!raw) return defaultAccuracyRows();
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return defaultAccuracyRows();
    const defaults = defaultAccuracyRows();
    return defaults.map((d) => {
      const hit = arr.find((r) => r && r.dataset === d.dataset);
      const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
      return hit ? { dataset: d.dataset, official: num(hit.official), vendor: num(hit.vendor) } : d;
    });
  } catch {
    return defaultAccuracyRows();
  }
}

export function saveAccuracyRows(rows: AccuracyRow[]): void {
  saveJSON('accuracy', rows);
}

/** 效果验收判定容差（百分数，验收清单要求 ±2%~±4%） */
export function loadAccuracyTolerance(): number {
  try {
    const raw = localStorage.getItem(PREFIX + 'accuracyTolerance');
    const v = raw == null ? 4 : Number(raw);
    return Number.isFinite(v) && v >= 1 && v <= 10 ? v : 4;
  } catch {
    return 4;
  }
}

export function saveAccuracyTolerance(v: number): void {
  saveJSON('accuracyTolerance', v);
}

/** 统一评分标准（导入非法配置时回退默认，保证评分口径不失真） */
export function loadStandard(): ScoreStandard {
  try {
    const raw = localStorage.getItem(PREFIX + 'standard');
    if (!raw) return DEFAULT_STANDARD;
    const parsed = JSON.parse(raw);
    return validateStandard(parsed) ? parsed : DEFAULT_STANDARD;
  } catch {
    return DEFAULT_STANDARD;
  }
}

export function saveStandard(s: ScoreStandard): void {
  saveJSON('standard', s);
}

export function resetStandard(): ScoreStandard {
  saveJSON('standard', DEFAULT_STANDARD);
  return DEFAULT_STANDARD;
}

const HISTORY_KEY = 'history';
const MAX_HISTORY = 12;

/** 存入历史前裁剪大字段，避免撑爆 localStorage */
function trimReport(report: Report): Report {
  const clip = (s: string, n = 400) => (s.length > n ? `${s.slice(0, n)}…（已截断）` : s);
  return {
    ...report,
    perf: {
      ...report.perf,
      suites: report.perf.suites.map((s) => ({
        ...s,
        records: s.records.map((r) => ({ ...r, content: clip(r.content, 160), reasoning: '' })),
      })),
    },
    func: {
      ...report.func,
      results: report.func.results.map((r) => ({
        ...r,
        outputs: r.outputs.map((o) => clip(o, 1200)),
        reasoning: clip(r.reasoning, 300),
      })),
    },
    // KVV 用例数量多，只保留状态与说明，丢弃原始响应片段
    kvv: report.kvv
      ? {
          ...report.kvv,
          suites: report.kvv.suites.map((s) => ({
            ...s,
            checks: s.checks.map((c) => ({
              ...c,
              raw: undefined,
              detail: clip(c.detail, 300),
              got: c.got ? clip(c.got, 160) : undefined,
            })),
          })),
        }
      : undefined,
    // 验收结果同样裁剪长文本
    acceptance: report.acceptance
      ? {
          ...report.acceptance,
          suites: report.acceptance.suites.map((s) => ({
            ...s,
            checks: s.checks.map((c) => ({
              ...c,
              detail: clip(c.detail, 300),
              got: c.got ? clip(c.got, 160) : undefined,
            })),
          })),
        }
      : undefined,
  };
}

export function loadHistory(): Report[] {
  try {
    const raw = localStorage.getItem(PREFIX + HISTORY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveReportToHistory(report: Report): { ok: boolean; error?: string } {
  const history = loadHistory();
  const next = [trimReport(report), ...history.filter((r) => r.id !== report.id)].slice(0, MAX_HISTORY);
  for (let i = next.length; i >= 1; i--) {
    if (saveJSON(HISTORY_KEY, next.slice(0, i))) return { ok: true };
  }
  return { ok: false, error: '浏览器本地存储空间不足，历史记录未保存（报告仍可导出）' };
}

export function deleteHistory(id: string): Report[] {
  const next = loadHistory().filter((r) => r.id !== id);
  saveJSON(HISTORY_KEY, next);
  return next;
}

export function clearHistory(): Report[] {
  saveJSON(HISTORY_KEY, []);
  return [];
}
