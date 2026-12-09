import type { RequestRecord, SloSummary, Stats } from '../types';

export function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function buildStats(
  records: RequestRecord[],
  getValue: (r: RequestRecord) => number | null | undefined,
): Stats {
  const count = records.length;
  const okRecords = records.filter((r) => r.ok);
  const values = okRecords
    .map(getValue)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
    .sort((a, b) => a - b);
  const n = values.length;
  const mean = n ? values.reduce((a, b) => a + b, 0) / n : 0;
  const variance = n ? values.reduce((a, b) => a + (b - mean) ** 2, 0) / n : 0;
  return {
    count,
    ok: okRecords.length,
    failed: count - okRecords.length,
    successRate: count ? (okRecords.length / count) * 100 : 0,
    mean,
    min: n ? values[0] : 0,
    max: n ? values[n - 1] : 0,
    p50: percentile(values, 50),
    p90: percentile(values, 90),
    p95: percentile(values, 95),
    p99: percentile(values, 99),
    stddev: Math.sqrt(variance),
  };
}

export function summarizeRecords(records: RequestRecord[]) {
  return {
    ttft: buildStats(records, (r) => r.ttftMs),
    total: buildStats(records, (r) => r.totalMs),
    tps: buildStats(records, (r) => (r.tps > 0 ? r.tps : null)),
    itl: buildStats(records, (r) => r.itlMs),
  };
}

/** 一段时间窗口内的吞吐指标（仅统计成功请求） */
export interface Throughput {
  wallMs: number;
  /** 每秒完成请求数 */
  qps: number;
  /** 每分钟完成请求数 */
  rpm: number;
  /** 每分钟处理 token 数（输入 + 输出） */
  tpm: number;
  inputTpm: number;
  outputTpm: number;
  promptTokens: number;
  completionTokens: number;
}

export function throughputOf(records: RequestRecord[], wallMs: number): Throughput {
  const ok = records.filter((r) => r.ok);
  const promptTokens = ok.reduce((a, r) => a + r.promptTokens, 0);
  const completionTokens = ok.reduce((a, r) => a + r.completionTokens, 0);
  const minutes = wallMs > 0 ? wallMs / 60000 : 0;
  const seconds = wallMs > 0 ? wallMs / 1000 : 0;
  return {
    wallMs,
    qps: seconds > 0 ? ok.length / seconds : 0,
    rpm: minutes > 0 ? ok.length / minutes : 0,
    tpm: minutes > 0 ? (promptTokens + completionTokens) / minutes : 0,
    inputTpm: minutes > 0 ? promptTokens / minutes : 0,
    outputTpm: minutes > 0 ? completionTokens / minutes : 0,
    promptTokens,
    completionTokens,
  };
}

/**
 * SLO 达标率（goodput）：同时满足 TTFT 与 ITL 阈值的请求占比。
 * 流式请求按 TTFT + ITL 判定；非流式请求（无 TTFT）按端到端耗时 ≤ ttftMs 判定。
 * 无成功请求时返回 null。
 */
export function sloOf(records: RequestRecord[], ttftMs: number, itlMs: number): SloSummary | null {
  const ok = records.filter((r) => r.ok);
  if (!ok.length) return null;
  const meet = ok.filter((r) => {
    if (r.ttftMs != null && r.itlMs != null) {
      return r.ttftMs <= ttftMs && r.itlMs <= itlMs;
    }
    return r.totalMs <= ttftMs;
  }).length;
  return { ttftMs, itlMs, total: ok.length, meet, rate: (meet / ok.length) * 100 };
}

/** 大数字缩写：1234 → 1.2K，2345678 → 2.35M */
export function fmtRate(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (abs >= 1e4) return `${(v / 1e3).toFixed(1)}K`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(2)}K`;
  return v.toFixed(abs >= 100 ? 0 : 1);
}

export function fmtMs(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  if (v < 1000) return `${Math.round(v)} ms`;
  return `${(v / 1000).toFixed(2)} s`;
}

export function fmtNum(v: number | null | undefined, digits = 1): string {
  if (v == null || !Number.isFinite(v)) return '—';
  return v.toFixed(digits);
}

export function fmtPct(v: number | null | undefined, digits = 1): string {
  if (v == null || !Number.isFinite(v)) return '—';
  return `${v.toFixed(digits)}%`;
}

export function fmtDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)} s`;
  const m = Math.floor(s / 60);
  const rest = Math.round(s % 60);
  return `${m} 分 ${rest} 秒`;
}

export function fmtTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 统计错误类型分布 */
export function errorBreakdown(records: RequestRecord[]): { label: string; count: number }[] {
  const map = new Map<string, number>();
  for (const r of records) {
    if (r.ok) continue;
    let label = r.error || '未知错误';
    const http = label.match(/^HTTP (\d{3})/);
    if (http) label = `HTTP ${http[1]}`;
    else if (/超时/.test(label)) label = '请求超时';
    else if (/网络请求失败|CORS|Failed to fetch/i.test(label)) label = '网络/CORS 失败';
    map.set(label, (map.get(label) ?? 0) + 1);
  }
  return [...map.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}
