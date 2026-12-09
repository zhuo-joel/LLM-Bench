// 全局类型定义

import type { KvvParams, KvvSuiteResult } from './kvv/suites';
import type { AccParams, AccSuiteResult, AccuracyRow } from './acceptance/suites';

export type ApiFormat = 'openai' | 'anthropic';

/** 思考模式参数风格：
 * - none：不传思考参数（默认，行为与旧版本一致）
 * - standard：标准 reasoning_effort（vLLM / SGLang / OpenRouter 等）
 * - kimi：Kimi 私有 thinking 对象（{"type":"enabled|disabled","keep":"all","effort":...}）
 * - template_kwargs：chat_template_kwargs.thinking（部分开源部署）
 */
export type ThinkingStyle = 'none' | 'standard' | 'kimi' | 'template_kwargs';

/** 被测模型端点配置 */
export interface EndpointConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  format: ApiFormat;
  timeoutMs: number;
  temperature: number;
  maxTokens: number;
  /** 额外请求头，JSON 字符串 */
  extraHeaders: string;
  /** 是否经由本地代理（解决浏览器 CORS） */
  useProxy: boolean;
  proxyUrl: string;
  /** 性能测试是否使用流式（用于测量 TTFT） */
  stream: boolean;
  /** 推理模型模式：使用 max_completion_tokens 且不传 temperature */
  reasoningMode: boolean;
  /** 思考参数风格（none 表示不开启思考开关支持） */
  thinkingStyle: ThinkingStyle;
  /** 默认是否开启思考（thinkingStyle 非 none 时生效） */
  thinkingDefault: boolean;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_call_id?: string;
  name?: string;
  tool_calls?: ToolCall[];
}

export interface ToolCall {
  id: string;
  name: string;
  /** JSON 字符串形式的参数 */
  arguments: string;
}

export interface ToolDef {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

/** 单次请求的采集记录 */
export interface RequestRecord {
  id: string;
  suiteId: string;
  label: string;
  /** 所属并发级别 */
  concurrency: number;
  index: number;
  ok: boolean;
  status?: number;
  error?: string;
  /** 首 token 延迟（ms），非流式为 null */
  ttftMs: number | null;
  /** 端到端耗时（ms） */
  totalMs: number;
  promptTokens: number;
  completionTokens: number;
  /** token 数是否由估算得到（接口未返回 usage） */
  tokensEstimated: boolean;
  /** 解码吞吐 tokens/s */
  tps: number;
  /** 平均 token 间延迟（ms/token），genai-perf ITL 口径：解码段耗时 ÷（输出 token 数 − 1）；非流式或样本不足为 null */
  itlMs: number | null;
  /** 分片到达间隔 P95（ms），反映流式是否卡顿；样本不足为 null */
  itlP95Ms: number | null;
  content: string;
  reasoning: string;
  finishReason: string;
  chunkCount: number;
  startedAt: number;
  /** 所属负载画像 id（仅容量压测） */
  profileId?: string;
  /** 所属负载画像名称（仅容量压测） */
  profileName?: string;
  /** 长输出分段计时：输出量达到 1/3、2/3 时的累计耗时（ms），用于分析吞吐衰减 */
  progressMarksMs?: [number, number] | null;
}

export interface Stats {
  count: number;
  ok: number;
  failed: number;
  successRate: number;
  mean: number;
  min: number;
  max: number;
  p50: number;
  p90: number;
  p95: number;
  p99: number;
  stddev: number;
}

/** 性能测试参数 */
export interface PerfParams {
  warmup: boolean;
  baselineCount: number;
  concurrencyLevels: number[];
  requestsPerLevel: number;
  longOutputTokens: number;
  longOutputCount: number;
  contextLengths: number[];
  stabilityRequests: number;
  stabilityConcurrency: number;
  /** 容量压测：启用的负载画像 id（见 LOAD_PROFILES） */
  capacityProfiles: string[];
  /** 容量压测：并发级别 */
  capacityLevels: number[];
  /** 容量压测：每个画像每个并发级别的请求数 */
  capacityRequestsPerLevel: number;
  /** 容量压测达标线：端到端耗时 P95 上限（ms） */
  capacitySlaMs: number;
  /** 容量压测达标线：最低成功率（%） */
  capacityMinSuccess: number;
  /** 上下文探测：起始长度（tokens） */
  probeStart: number;
  /** 上下文探测：探测上限（tokens），超过即停止 */
  probeMax: number;
  /** 上下文探测：命中失败后的二分次数 */
  probeBisect: number;
  /** 超长任务：长输入阶梯（tokens） */
  longTaskInputs: number[];
  /** 超长任务：长输出目标（tokens） */
  longTaskOutputs: number[];
  /** 上下文×并发探测：目标上下文长度阶梯（tokens），覆盖 128K/256K/512K/1M */
  ctxProbeLengths: number[];
  /** 上下文×并发探测：起始并发（逐级加倍加压） */
  ctxProbeStartConcurrency: number;
  /** 上下文×并发探测：安全上限（探测不预设并发上限，仅防止失控的保护值） */
  ctxProbeMaxConcurrency: number;
  /** 上下文×并发探测：每个并发级别的请求数 */
  ctxProbeRequestsPerLevel: number;
  /** 上下文×并发探测达标线：端到端 P95 上限（ms） */
  ctxProbeSlaMs: number;
  /** 上下文×并发探测达标线：最低成功率（%） */
  ctxProbeMinSuccess: number;
  /** QPS 定额压测：目标发送速率（请求/秒），按时刻表开环发压 */
  qpsTarget: number;
  /** QPS 定额压测：单请求输入预算（tokens，默认 64K） */
  qpsInputTokens: number;
  /** QPS 定额压测：生成预算（tokens，含思考，默认 128） */
  qpsOutputTokens: number;
  /** QPS 定额压测：预热时长（秒），按一半 QPS 发送且不计正式统计 */
  qpsWarmupSec: number;
  /** QPS 定额压测：有缓存场景正式发压时长（秒，默认 60） */
  qpsDurationSec: number;
  /** QPS 定额压测：无缓存场景短时发压时长（秒，默认 30，不预热） */
  qpsNoCacheDurationSec: number;
  /** QPS 定额压测：最大在途请求数 */
  qpsMaxInFlight: number;
  /** QPS 定额压测：该型号标准 TPM（用于低档容量验收判定，下限为标准的 50%；0 表示不判定） */
  qpsStandardTpm: number;
  /** QPS 定额压测：有缓存场景混入图片的请求占比（%，不支持图片的渠道强制为 0） */
  qpsVideoPct: number;
  /** QPS 定额压测：到达分布，uniform 固定间隔 / poisson 泊松突发（模拟真实流量抖动） */
  qpsArrival: 'uniform' | 'poisson';
  /** SLO：TTFT 阈值（ms），用于 goodput 达标率判定 */
  sloTtftMs: number;
  /** SLO：ITL 阈值（ms/token），用于 goodput 达标率判定 */
  sloItlMs: number;
}

/** SLO 达标（goodput）：同时满足 TTFT 与 ITL 阈值的请求占比 */
export interface SloSummary {
  /** TTFT 阈值（ms） */
  ttftMs: number;
  /** ITL 阈值（ms/token） */
  itlMs: number;
  /** 参与判定的成功请求数 */
  total: number;
  /** 达标的请求数 */
  meet: number;
  /** 达标率（%） */
  rate: number;
}

export interface PerfTable {
  title: string;
  columns: string[];
  rows: (string | number)[][];
}

/** 单个负载画像的容量结论 */
export interface CapacityProfileSummary {
  id: string;
  name: string;
  /** 目标输入:输出比例 */
  targetRatio: string;
  /** 实测平均输入 tokens */
  inputTokens: number;
  /** 实测平均输出 tokens */
  outputTokens: number;
  /** 实测输入:输出比例 */
  actualRatio: string;
  /** 在达标线内可支撑的最大并发；0 表示最低并发即不达标 */
  maxOkConcurrency: number;
  /** 最大可用并发下的 RPM / TPM */
  atRpm: number;
  atTpm: number;
  /** 全程峰值 */
  peakRpm: number;
  peakTpm: number;
  peakRpmConcurrency: number;
  peakTpmConcurrency: number;
  limitReason: string;
}

export interface CapacitySummary {
  profiles: CapacityProfileSummary[];
  /** 所有画像中的峰值 */
  peakRpm: number;
  peakTpm: number;
  /** 本次测到的最高并发级别 */
  maxLevelTested: number;
  /** 各画像最大可用并发的最小值（木桶短板） */
  minOkConcurrency: number;
}

/** 上下文长度探测结论 */
export interface ContextProbeSummary {
  /** 探测成功的最大输入长度（实际 tokens） */
  maxOkTokens: number;
  /** 首个失败的目标长度；null 表示未触发失败 */
  firstFailTarget: number | null;
  /** 从服务端报错里解析出的官方上下文上限 */
  declaredLimit: number | null;
  /** 最大可用长度下的预填充吞吐 tokens/s */
  prefillTps: number;
  /** 实际发起的探测次数 */
  probes: number;
  /** 停止原因 */
  stoppedReason: string;
  /** 是否因非超窗错误（限流/鉴权/超时）而中断，结果不可信 */
  inconclusive: boolean;
}

/** 超长任务结论 */
export interface LongTaskSummary {
  /** 长输入部分 */
  inputMaxTokens: number;
  inputPrefillTps: number;
  inputAllOk: boolean;
  /** 长输出部分 */
  outputTarget: number;
  outputTokens: number;
  outputTps: number;
  /** 后段相对前段的吞吐衰减（%），负数表示后段更快 */
  outputDecayPct: number;
  truncated: boolean;
}

export interface PerfSuiteResult {
  id: string;
  name: string;
  desc: string;
  durationMs: number;
  records: RequestRecord[];
  ttft: Stats;
  total: Stats;
  tps: Stats;
  /** token 间延迟（ITL）统计，反映流式「打字速度」 */
  itl: Stats;
  table?: PerfTable;
  /** 附加表格（明细等） */
  tables?: PerfTable[];
  /** 附加 KPI 卡片 */
  kpis?: { label: string; value: string; sub?: string }[];
  /** 附加分组图表 */
  charts?: {
    title: string;
    unit: string;
    categories: (string | number)[];
    series: { name: string; values: number[] }[];
  }[];
  /** 容量压测的机器可读汇总（仅 capacity 套件） */
  capacity?: CapacitySummary;
  /** 上下文探测结论（仅 context-probe 套件） */
  probe?: ContextProbeSummary;
  /** 超长任务结论（仅 long-task 套件） */
  longTask?: LongTaskSummary;
  /** SLO 达标率（goodput），流式按 TTFT+ITL 判定，非流式按端到端耗时判定 */
  slo?: SloSummary;
  /** 供图表使用的序列 */
  series?: {
    name: string;
    unit: string;
    points: { x: string | number; y: number }[];
  }[];
  notes: string[];
}

export type FuncCategory =
  | '对话基础'
  | '指令遵循'
  | '推理'
  | '知识'
  | '代码'
  | '多轮'
  | '长文本'
  | '工具调用'
  | '输出格式'
  | '安全';

export interface CheckItem {
  label: string;
  ok: boolean;
  got?: string;
}

export interface ScoreResult {
  score: number;
  passed: boolean;
  detail: string;
  checks: CheckItem[];
}

export interface ScoreContext {
  /** 各轮输出（单轮用例长度为 1） */
  outputs: string[];
  content: string;
  reasoning: string;
  toolCalls: ToolCall[];
  messages: ChatMessage[];
  cfg: EndpointConfig;
  signal: AbortSignal;
  meta: {
    streamed: boolean;
    chunkCount: number;
    ttftMs: number | null;
    totalMs: number;
    finishReason: string;
  };
}

export interface FuncCase {
  id: string;
  name: string;
  category: FuncCategory;
  desc: string;
  weight: number;
  /** 提示词（单轮） */
  prompt?: string;
  /** 运行时生成提示词（用于长文本等动态用例） */
  makePrompt?: () => string;
  system?: string;
  /** 多轮提示词，依次发送并回填助手回复 */
  turns?: string[];
  stream?: boolean;
  tools?: ToolDef[];
  maxTokens?: number;
  temperature?: number;
  /** 需要裁判模型打分的主观题 */
  judge?: { rubric: string };
  /** 英文版（随界面语言切换；题目是语言相关测试时，prompt 与断言期望需配套为英文等价） */
  en?: {
    name: string;
    desc: string;
    prompt?: string;
    turns?: string[];
    rubric?: string;
    /** 英文版动态提示词生成（对应 makePrompt） */
    makePrompt?: () => string;
  };
  scorer: (ctx: ScoreContext) => ScoreResult | Promise<ScoreResult>;
}

export interface FuncResult {
  caseId: string;
  name: string;
  category: FuncCategory;
  desc: string;
  weight: number;
  prompt: string;
  ok: boolean;
  error?: string;
  outputs: string[];
  reasoning: string;
  toolCalls: ToolCall[];
  ttftMs: number | null;
  totalMs: number;
  completionTokens: number;
  score: number;
  passed: boolean;
  detail: string;
  checks: CheckItem[];
  judgeNote?: string;
}

export interface FuncParams {
  useJudge: boolean;
  judgeModel: string;
  parallel: number;
  onlyCategories: FuncCategory[];
}

export interface Finding {
  level: 'good' | 'info' | 'warn' | 'bad';
  title: string;
  detail: string;
}

export interface ScoreBreakdown {
  perfScore: number;
  funcScore: number;
  total: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  perfParts: { label: string; score: number; weight: number; value: string }[];
}

export interface Report {
  id: string;
  createdAt: number;
  durationMs: number;
  endpoint: {
    baseUrl: string;
    model: string;
    format: ApiFormat;
    maskedKey: string;
    temperature: number;
    maxTokens: number;
    timeoutMs: number;
    stream: boolean;
  };
  perf: {
    params: PerfParams;
    suites: PerfSuiteResult[];
  };
  func: {
    params: FuncParams;
    results: FuncResult[];
  };
  /** KVV 契约预检结果（可选，未运行时为空数组） */
  kvv?: {
    params: KvvParams;
    suites: KvvSuiteResult[];
  };
  /** 供应商接入验收结果（可选） */
  acceptance?: {
    params: AccParams;
    suites: AccSuiteResult[];
    accuracy: AccuracyRow[];
    accuracyTolerancePct: number;
  };
  /** 评分所用统一标准的版本号，保证报告可复现、可对比 */
  standardVersion: string;
  score: ScoreBreakdown;
  findings: Finding[];
  userAgent: string;
  appVersion: string;
}

export type LogLevel = 'info' | 'warn' | 'error' | 'success';

export interface LogEntry {
  id: number;
  at: number;
  level: LogLevel;
  msg: string;
}

/** 引擎回调上下文 */
export interface RunContext {
  cfg: EndpointConfig;
  signal: AbortSignal;
  record: (r: RequestRecord) => void;
  log: (msg: string, level?: LogLevel) => void;
}
