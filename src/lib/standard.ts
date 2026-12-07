// 统一评分标准：所有阈值、权重与评级线的唯一定义处。
// 目标：任何团队使用同一版本的 standard 配置，就能得到口径一致、可横向对比的评分。
// 修改评分规则时只允许在这里改，并递增 STANDARD_VERSION；报告会记录所用标准版本。

/** 阈值表条目：[界限值, 得分]。lower 型从小到大排列（v <= limit 即命中），higher 型从大到小排列（v >= limit 即命中） */
export type Threshold = [number, number];

export interface LowerRule {
  table: Threshold[];
  fallback: number;
}

export interface HigherRule {
  table: Threshold[];
  fallback: number;
}

export interface ScoreStandard {
  /** 标准版本号，随规则变更递增（日期.序号） */
  version: string;
  /** 评级分数线：total >= 该值即获得对应评级，D 为其余情况 */
  gradeLines: { S: number; A: number; B: number; C: number };
  /** 综合分构成：性能与功能的混合权重（合计 1.0） */
  blend: { perf: number; func: number };
  /** 首 token 延迟（越低越好，ms） */
  ttft: { weight: number; rule: LowerRule };
  /** 解码吞吐（越高越好，tokens/s） */
  tps: { weight: number; rule: HigherRule };
  /** 并发表现：成功率 + P95 的组合分 */
  concurrency: {
    weight: number;
    success: HigherRule;
    p95: LowerRule;
    /** [成功率占比, P95 占比] */
    mix: [number, number];
  };
  /** 比例×并发容量：可达率 + 峰值 TPM 的组合分 */
  capacity: {
    weight: number;
    tpm: HigherRule;
    /** [可达率占比, TPM 占比] */
    mix: [number, number];
  };
  /** 长时间稳定性（成功率，越高越好） */
  stability: { weight: number; rule: HigherRule };
  /** 长上下文（成功率，越高越好） */
  longContext: { weight: number; rule: HigherRule };
  /** 上下文窗口探测（实测最大 tokens，越高越好） */
  contextProbe: { weight: number; rule: HigherRule };
  /** 超长任务：输入成功率 + 吞吐衰减 + 长输出吞吐 的组合分 */
  longTask: {
    weight: number;
    decay: LowerRule;
    tps: HigherRule;
    /** [输入成功占比, 衰减占比, 吞吐占比] */
    mix: [number, number, number];
    /** 无法测吞吐时的兜底分 */
    tpsFallback: number;
  };
}

export const STANDARD_VERSION = '2026-12-07.v1';

/** 默认评分标准（即 v1 的原始阈值，保持历史报告可复现） */
export const DEFAULT_STANDARD: ScoreStandard = {
  version: STANDARD_VERSION,
  gradeLines: { S: 90, A: 80, B: 70, C: 60 },
  blend: { perf: 0.45, func: 0.55 },
  ttft: {
    weight: 30,
    rule: { table: [[300, 100], [600, 88], [1200, 74], [2500, 55], [5000, 35]], fallback: 20 },
  },
  tps: {
    weight: 25,
    rule: { table: [[60, 100], [40, 88], [25, 74], [12, 55], [6, 35]], fallback: 20 },
  },
  concurrency: {
    weight: 25,
    success: { table: [[99.5, 100], [97, 88], [92, 72], [80, 50]], fallback: 25 },
    p95: { table: [[3000, 100], [6000, 88], [12000, 72], [25000, 50]], fallback: 25 },
    mix: [0.6, 0.4],
  },
  capacity: {
    weight: 15,
    tpm: { table: [[300000, 100], [120000, 88], [60000, 74], [20000, 55], [5000, 35]], fallback: 20 },
    mix: [0.6, 0.4],
  },
  stability: {
    weight: 10,
    rule: { table: [[99.5, 100], [97, 85], [90, 65], [80, 45]], fallback: 25 },
  },
  longContext: {
    weight: 10,
    rule: { table: [[100, 100], [99, 88], [90, 70]], fallback: 40 },
  },
  contextProbe: {
    weight: 10,
    rule: {
      table: [[200000, 100], [128000, 92], [64000, 80], [32000, 65], [16000, 48]],
      fallback: 30,
    },
  },
  longTask: {
    weight: 10,
    decay: { table: [[5, 100], [15, 88], [30, 70], [50, 50]], fallback: 30 },
    tps: { table: [[40, 100], [25, 85], [12, 65], [6, 45]], fallback: 25 },
    mix: [0.3, 0.35, 0.35],
    tpsFallback: 60,
  },
};

/** 指标口径定义：报告与文档共用，保证「同名指标同口径」 */
export const METRIC_DEFINITIONS: { name: string; def: string }[] = [
  { name: 'TTFT', def: '从发出请求到收到第一个内容分片（content / reasoning / tool_calls 任一）的耗时，需开启流式；非流式请求不提供该指标。' },
  { name: '解码吞吐', def: '输出 tokens ÷（总耗时 − TTFT）。接口返回 usage 时用真实 token 数，否则按本地估算并在报告中标注 *。' },
  { name: 'QPS / RPM', def: '成功请求数 ÷ 该并发级别的墙钟时间（秒 / 分钟）。失败请求不计入分子。' },
  { name: 'TPM', def: '(输入 + 输出 tokens) ÷ 墙钟时间（分钟），可拆为输入 TPM 与输出 TPM。' },
  { name: '预填充吞吐', def: '输入 tokens ÷ TTFT，反映长输入场景的处理速度。' },
  { name: '最大可用并发', def: '在达标线（默认成功率 ≥ 95% 且 P95 ≤ 15 s）内可支撑的最高并发级别；0 表示最低并发即不达标。' },
  { name: '上下文长度', def: '以接口返回的 usage.prompt_tokens 为准；探测失败的长度取本地估算值。实测可用值通常略低于官方标称值。' },
  { name: '成功率', def: '成功请求数 ÷ 总请求数 × 100%；HTTP 2xx 且完成流式读取视为成功，429/5xx/超时/网络错误均记为失败。' },
];

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function validateRule(rule: unknown): boolean {
  const r = rule as { table?: unknown; fallback?: unknown };
  return (
    Array.isArray(r?.table) &&
    r.table.every(
      (t) => Array.isArray(t) && t.length === 2 && isFiniteNum(t[0]) && isFiniteNum(t[1]),
    ) &&
    isFiniteNum(r?.fallback)
  );
}

/** 校验导入的标准配置是否结构完整；不完整则拒绝，避免半损坏配置导致评分失真 */
export function validateStandard(raw: unknown): raw is ScoreStandard {
  const s = raw as ScoreStandard;
  if (!s || typeof s !== 'object') return false;
  if (typeof s.version !== 'string' || !s.version) return false;
  const g = s.gradeLines;
  if (!g || ![g.S, g.A, g.B, g.C].every(isFiniteNum)) return false;
  const b = s.blend;
  if (!b || !isFiniteNum(b.perf) || !isFiniteNum(b.func) || Math.abs(b.perf + b.func - 1) > 1e-6) {
    return false;
  }
  if (!validateRule(s.ttft?.rule) || !validateRule(s.tps?.rule)) return false;
  if (!validateRule(s.concurrency?.success) || !validateRule(s.concurrency?.p95)) return false;
  if (!validateRule(s.capacity?.tpm)) return false;
  if (!validateRule(s.stability?.rule) || !validateRule(s.longContext?.rule)) return false;
  if (!validateRule(s.contextProbe?.rule)) return false;
  if (!validateRule(s.longTask?.decay) || !validateRule(s.longTask?.tps)) return false;
  for (const part of [s.ttft, s.tps, s.concurrency, s.capacity, s.stability, s.longContext, s.contextProbe, s.longTask]) {
    if (!part || !isFiniteNum(part.weight)) return false;
  }
  return true;
}

/** 序列化导出标准配置（供团队间共享同一口径） */
export function exportStandard(standard: ScoreStandard): string {
  return JSON.stringify({ kind: 'llm-bench.score-standard', ...standard }, null, 2);
}

/** 解析导入的标准配置；返回 null 表示格式或内容非法 */
export function importStandard(text: string): ScoreStandard | null {
  try {
    const obj = JSON.parse(text);
    const candidate = obj && typeof obj === 'object' && 'kind' in obj ? { ...obj, kind: undefined } : obj;
    if (!validateStandard(candidate)) return null;
    return candidate as ScoreStandard;
  } catch {
    return null;
  }
}
