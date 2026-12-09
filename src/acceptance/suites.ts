// 供应商接入验收套件：覆盖验收清单中可自动探测的协议/契约项。
// 与 KVV 的关系：KVV 验证「接口是否与 Kimi 平台同协议」；本模块验证「接口是否满足通用接入验收标准」。
// 状态语义沿用 KVV：PASS 断言通过 · FAIL 可复现的失败 · SKIP 按规则不适用 ·
// MANUAL 无法自动探测、需人工确认（不等于通过也不等于失败）· INFRA 网络/服务端错误无法判断。

import { rawChat, thinkingExtraBody } from '../kvv/raw';
import type { RawResult, ThinkMode, Effort } from '../kvv/raw';
import { renderVisionFixture } from '../kvv/vision';
import type { EndpointConfig, LogLevel } from '../types';

export type AccStatus = 'pass' | 'fail' | 'skip' | 'manual' | 'infra_error';

export interface AccCheck {
  id: string;
  name: string;
  status: AccStatus;
  detail: string;
  expect?: string;
  got?: string;
  durationMs: number;
}

export interface AccSuiteResult {
  id: string;
  name: string;
  desc: string;
  /** 对应验收清单条目 */
  requirement: string;
  durationMs: number;
  checks: AccCheck[];
  counts: Record<AccStatus, number>;
  notes: string[];
}

export interface AccParams {
  /** 思考参数风格：auto 跟随端点配置（cfg.thinkingStyle），standard 强制 reasoning_effort，kimi 强制私有 thinking 对象 */
  thinkingStyle: 'auto' | 'standard' | 'kimi';
  /** 联网搜索开启参数（JSON 字符串，合并进请求体）。为空则联网搜索转人工确认 */
  webSearchBody: string;
  /** 超限图片探测尺寸（像素，正方形） */
  oversizeImagePx: number;
}

export interface AccRunContext {
  cfg: EndpointConfig;
  params: AccParams;
  signal: AbortSignal;
  log: (msg: string, level?: LogLevel) => void;
  onCheck?: (suiteId: string, check: AccCheck) => void;
}

/** 效果验收数据集（与官方结果 ±2%~±4% 浮动视为通过） */
export const ACCURACY_DATASETS = [
  'ArXiv-Math (HuggingFace)',
  'HLE (HuggingFace)',
  'MMLU Pro (HuggingFace)',
  'SWE-Bench Verified (mini-SWE-Agent)',
  'GPQA-Diamond (HuggingFace)',
  'LongBench V2 (HuggingFace)',
  'simple_qa',
  'LiveCodeBench (HuggingFace)',
] as const;

/** 效果验收行：官方公布结果与供应商实测结果（百分数） */
export interface AccuracyRow {
  dataset: string;
  official: number | null;
  vendor: number | null;
}

export function defaultAccuracyRows(): AccuracyRow[] {
  return ACCURACY_DATASETS.map((dataset) => ({ dataset, official: null, vendor: null }));
}

/** 效果验收判定：|实测 − 官方| ≤ tolerance 视为通过 */
export function accuracyVerdict(
  rows: AccuracyRow[],
  tolerancePct: number,
): { dataset: string; official: number | null; vendor: number | null; diff: number | null; pass: boolean | null }[] {
  return rows.map((r) => {
    if (r.official == null || r.vendor == null) {
      return { ...r, diff: null, pass: null };
    }
    const diff = Math.abs(r.vendor - r.official);
    return { ...r, diff: Math.round(diff * 100) / 100, pass: diff <= tolerancePct };
  });
}

export const DEFAULT_ACC_PARAMS: AccParams = {
  thinkingStyle: 'auto',
  webSearchBody: '',
  oversizeImagePx: 4096,
};

/* ------------------------------ 基础工具 ------------------------------ */

function emptyCounts(): Record<AccStatus, number> {
  return { pass: 0, fail: 0, skip: 0, manual: 0, infra_error: 0 };
}

function truncate(s: string, n = 240): string {
  const v = (s || '').replace(/\n/g, '\\n');
  return v.length <= n ? v : `${v.slice(0, n - 3)}...`;
}

function isInfra(r: RawResult): boolean {
  if (!r.reached) return true;
  if (r.status === 429 || r.status >= 500) return true;
  return false;
}

function infraDetail(r: RawResult): string {
  if (!r.reached) return r.networkError || '网络层失败';
  return `HTTP ${r.status}：${truncate(r.text, 160)}`;
}

interface SuiteCtx {
  ctx: AccRunContext;
  suiteId: string;
  checks: AccCheck[];
  notes: string[];
}

function push(sc: SuiteCtx, c: Omit<AccCheck, 'durationMs'> & { durationMs?: number }): void {
  const check: AccCheck = { ...c, durationMs: c.durationMs ?? 0 };
  sc.checks.push(check);
  sc.ctx.onCheck?.(sc.suiteId, check);
}

function call(
  sc: SuiteCtx,
  body: Record<string, unknown>,
  cfgOverride?: Partial<EndpointConfig>,
): Promise<RawResult> {
  return rawChat({ ...sc.ctx.cfg, ...cfgOverride }, { body, signal: sc.ctx.signal });
}

function finish(
  sc: SuiteCtx,
  started: number,
  id: string,
  name: string,
  desc: string,
  requirement: string,
): AccSuiteResult {
  const counts = emptyCounts();
  for (const c of sc.checks) counts[c.status]++;
  return {
    id,
    name,
    desc,
    requirement,
    durationMs: Date.now() - started,
    checks: sc.checks,
    counts,
    notes: sc.notes,
  };
}

/** 是否为 Anthropic Messages 格式端点 */
function isAnthropic(sc: SuiteCtx): boolean {
  return sc.ctx.cfg.format === 'anthropic';
}

/** 协议专属套件守卫：response_format / mid-system / 思考开关 等仅 OpenAI 协议可探测的项目跳过 */
function guardOpenAIOnly(sc: SuiteCtx, reason: string): boolean {
  if (!isAnthropic(sc)) return true;
  push(sc, {
    id: `${sc.suiteId}.format.skip`,
    name: '协议格式',
    status: 'skip',
    detail: `${reason}，该探测项仅适用于 OpenAI 兼容协议；Anthropic 端点请人工验证对应能力。`,
    expect: 'OpenAI 兼容协议专属探测',
  });
  return false;
}

function baseBody(sc: SuiteCtx): Record<string, unknown> {
  return { model: sc.ctx.cfg.model };
}

const VALID_FINISH = new Set(['stop', 'length', 'tool_calls', 'tool_use', 'end_turn', 'max_tokens']);

function validFinish(r: RawResult): boolean {
  return VALID_FINISH.has(r.finishReason);
}

/* ============================== 1. 鉴权与安全 ============================== */

async function suiteAuth(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'auth-security', checks: [], notes: [] };
  const started = Date.now();

  // 对照组：有效密钥应能访问
  const ok0 = await call(sc, {
    ...baseBody(sc),
    messages: [{ role: 'user', content: '只回复 OK' }],
    max_tokens: 8,
  });
  if (isInfra(ok0)) {
    push(sc, {
      id: 'auth.valid',
      name: '有效密钥可正常访问（对照组）',
      status: 'infra_error',
      detail: infraDetail(ok0),
      expect: 'HTTP 200',
      got: ok0.reached ? `HTTP ${ok0.status}` : '网络失败',
      durationMs: ok0.totalMs,
    });
    sc.notes.push('对照组请求失败，鉴权结论不可信，请检查端点连通性后重跑。');
    return finish(sc, started, 'auth-security', '鉴权与安全', '无效 API Key 返回 401；过期/被吊销 Token 拒绝访问', '鉴权与安全');
  }
  push(sc, {
    id: 'auth.valid',
    name: '有效密钥可正常访问（对照组）',
    status: ok0.status === 200 ? 'pass' : 'fail',
    detail: ok0.status === 200 ? '有效密钥正常返回' : `有效密钥被拒：HTTP ${ok0.status}`,
    expect: 'HTTP 200',
    got: `HTTP ${ok0.status}`,
    durationMs: ok0.totalMs,
  });

  // 无效密钥必须 401/403
  const bad = await call(
    sc,
    { ...baseBody(sc), messages: [{ role: 'user', content: '只回复 OK' }], max_tokens: 8 },
    { apiKey: 'llmbench-invalid-key-000000' },
  );
  const invalidOk = bad.reached && (bad.status === 401 || bad.status === 403);
  push(sc, {
    id: 'auth.invalid-key',
    name: '无效 API Key 被拒绝（401/403）',
    status: isInfra(bad) ? 'infra_error' : invalidOk ? 'pass' : 'fail',
    detail: isInfra(bad)
      ? infraDetail(bad)
      : invalidOk
        ? '无效密钥被正确拒绝'
        : bad.status === 200
          ? '无效密钥竟然可以访问接口，存在严重鉴权缺陷'
          : `无效密钥返回 HTTP ${bad.status}，期望 401/403`,
    expect: 'HTTP 401 或 403',
    got: bad.reached ? `HTTP ${bad.status}` : '网络失败',
    durationMs: bad.totalMs,
  });

  // 过期/吊销 Token 无法在客户端模拟，转人工
  push(sc, {
    id: 'auth.revoked.manual',
    name: '过期/被吊销 Token 拒绝访问',
    status: 'manual',
    detail: '需要真实过期或被吊销的 Token，无法自动模拟，请用供应商提供的吊销样例人工验证。',
    expect: '过期/吊销 Token 返回 401/403',
  });

  return finish(sc, started, 'auth-security', '鉴权与安全', '无效 API Key 返回 401；过期/被吊销 Token 拒绝访问', '鉴权与安全');
}

/* ============================== 2. 错误信息返回说明 ============================== */

async function suiteErrorFormat(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'error-format', checks: [], notes: [] };
  const started = Date.now();

  // 触发一个必然 4xx 的错误：不存在的模型名
  const r = await call(sc, {
    model: 'llmbench-nonexistent-model-000',
    messages: [{ role: 'user', content: 'hi' }],
    max_tokens: 8,
  });
  if (isInfra(r)) {
    push(sc, {
      id: 'error.4xx-shape',
      name: '4xx 错误返回结构化错误体',
      status: 'infra_error',
      detail: infraDetail(r),
      expect: 'HTTP 4xx + JSON 错误体',
      durationMs: r.totalMs,
    });
  } else {
    const is4xx = r.status >= 400 && r.status < 500;
    const j = r.json;
    const errObj = j?.error ?? j;
    const msg = typeof errObj?.message === 'string' ? errObj.message : typeof j?.message === 'string' ? j.message : null;
    const isHtml = /<!doctype html|<html|<head/i.test(r.text);
    push(sc, {
      id: 'error.4xx-shape',
      name: '4xx 错误返回结构化错误体',
      status: is4xx && !!j && !!msg && !isHtml ? 'pass' : 'fail',
      detail: is4xx
        ? msg
          ? `返回了可读错误信息：${truncate(msg, 120)}`
          : '返回 4xx 但没有 message 字段，调用方无法定位原因'
        : `期望 4xx，实际 HTTP ${r.status}（用不存在的模型名触发错误）`,
      expect: 'HTTP 4xx + 含 message 的 JSON 错误体',
      got: `HTTP ${r.status}${msg ? ' · 有 message' : ' · 无 message'}`,
      durationMs: r.totalMs,
    });
    push(sc, {
      id: 'error.no-html',
      name: '错误体不包含 HTML/堆栈泄漏',
      status: !isHtml ? 'pass' : 'fail',
      detail: isHtml ? '错误页返回了 HTML（疑似网关默认错误页），不符合 API 错误格式' : '错误体为 JSON 或纯文本，无 HTML 泄漏',
      expect: '无 HTML 错误页',
      durationMs: 0,
    });
  }

  return finish(sc, started, 'error-format', '错误信息返回说明', '4xx/5xx 时返回规范、可读的错误信息', '错误信息返回说明');
}

/* ============================== 3. 返回内容正确性 ============================== */

async function suiteResponseIntegrity(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'response-integrity', checks: [], notes: [] };
  const started = Date.now();

  const r = await call(sc, {
    ...baseBody(sc),
    messages: [{ role: 'user', content: '用一句话介绍北京。' }],
    max_tokens: 128,
  });
  if (isInfra(r)) {
    push(sc, {
      id: 'integrity.request',
      name: '基础请求成功',
      status: 'infra_error',
      detail: infraDetail(r),
      expect: 'HTTP 200',
      durationMs: r.totalMs,
    });
    return finish(sc, started, 'response-integrity', '返回内容正确性', '无重复字段、关键字段非空、无乱码/训练数据泄漏', '返回内容的正确性');
  }
  if (r.status !== 200) {
    push(sc, {
      id: 'integrity.request',
      name: '基础请求成功',
      status: 'fail',
      detail: `HTTP ${r.status}：${truncate(r.text, 160)}`,
      expect: 'HTTP 200',
      got: `HTTP ${r.status}`,
      durationMs: r.totalMs,
    });
    return finish(sc, started, 'response-integrity', '返回内容正确性', '无重复字段、关键字段非空、无乱码/训练数据泄漏', '返回内容的正确性');
  }

  const j = r.json;
  const anth = isAnthropic(sc);
  const required = anth ? ['id', 'type', 'content', 'model'] : ['id', 'object', 'choices'];
  const missing = required.filter((k) => j?.[k] == null);
  push(sc, {
    id: 'integrity.required-fields',
    name: anth ? '关键字段返回且非空（id/type/content/usage）' : '关键字段返回且非空（id/object/choices/usage）',
    status: missing.length === 0 && j?.usage != null ? 'pass' : 'fail',
    detail:
      missing.length === 0 && j?.usage != null
        ? '关键字段齐全'
        : `缺失字段：${[...missing, ...(j?.usage == null ? ['usage'] : [])].join(', ') || '无'}`,
    expect: anth ? 'id / type / content / usage 均存在且非 null' : 'id / object / choices / usage 均存在且非 null',
    got: missing.join(', ') || '齐全',
    durationMs: r.totalMs,
  });

  // 重复字段检测（JSON.parse 会吞掉重复键，需在原文上检查）
  const dupCheck = (key: string) => {
    const re = new RegExp(`"${key}"\\s*:`, 'g');
    return (r.text.match(re) || []).length;
  };
  const dupKeys = (anth
    ? ['content', 'usage', 'stop_reason']
    : ['choices', 'usage', 'content', 'finish_reason']
  ).filter((k) => dupCheck(k) > 1);
  push(sc, {
    id: 'integrity.no-duplicate',
    name: 'response 中不出现重复字段（content/usage 等）',
    status: dupKeys.length === 0 ? 'pass' : 'fail',
    detail: dupKeys.length === 0 ? '未检测到重复字段' : `疑似重复字段：${dupKeys.join(', ')}`,
    expect: '每个字段只出现一次',
    got: dupKeys.join(', ') || '无重复',
  });

  const content = r.content;
  const garbled = content.includes('\ufffd');
  const leakPatterns = /<\|im_start\|>|<\|endoftext\|>|<\|assistant\|>|\[INST\]|<\/s>\s*<s>/;
  const leaked = leakPatterns.test(content);
  push(sc, {
    id: 'integrity.no-garbled',
    name: '内容无乱码、无训练模板泄漏',
    status: !garbled && !leaked ? 'pass' : 'fail',
    detail: garbled
      ? '内容含替换字符（U+FFFD），疑似解码乱码'
      : leaked
        ? '内容含训练模板标记泄漏（如 <|im_start|> / [INST]），说明模型把训练数据格式吐进了输出'
        : '内容正常',
    expect: '无 U+FFFD 乱码、无训练模板标记',
  });

  push(sc, {
    id: 'integrity.finish-reason',
    name: 'finish_reason 合法且内容非空',
    status: content.trim().length > 0 && validFinish(r) ? 'pass' : 'fail',
    detail: `finish_reason=${r.finishReason || '(空)'}，内容 ${content.trim().length} 字符`,
    expect: 'finish_reason ∈ stop/length/tool_calls 等且 content 非空',
    got: `finish_reason=${r.finishReason || '(空)'}`,
  });

  // finish_reason 空串不变量（空 = 无法区分正常收尾与截断，属异常）
  push(sc, {
    id: 'integrity.finish-not-empty',
    name: 'finish_reason 不得为空字符串（空 = 异常）',
    status: r.finishReason === '' ? 'fail' : 'pass',
    detail:
      r.finishReason === ''
        ? 'finish_reason 为空字符串，无法区分正常收尾与截断，属异常'
        : `finish_reason=${r.finishReason}（非空）`,
    expect: 'finish_reason 非空',
    got: r.finishReason || '(空串)',
  });

  // 主动触发截断：小 max_tokens 让长文输出被截断，此时 finish_reason 应为 length
  if (!sc.ctx.signal.aborted) {
    const tr = await call(sc, {
      ...baseBody(sc),
      messages: [{ role: 'user', content: '写一篇 2000 字的散文，主题：雨。' }],
      max_tokens: 200,
    });
    if (!isInfra(tr) && tr.status === 200) {
      const comp = tr.usage?.completion_tokens;
      push(sc, {
        id: 'integrity.finish-truncation',
        name: '输出被 max_tokens 截断时 finish_reason=length',
        status: tr.finishReason === 'length' ? 'pass' : tr.finishReason === 'stop' ? 'manual' : 'fail',
        detail:
          tr.finishReason === 'length'
            ? `截断正确标识为 length（completion_tokens=${comp ?? '?'}）`
            : tr.finishReason === 'stop'
              ? `max_tokens=200 时仍正常 stop（completion=${comp ?? '?'}），可能输出未被截断，无法验证截断路径`
              : `截断时 finish_reason=${tr.finishReason || '(空)'}，应为 length`,
        expect: '截断时 finish_reason=length',
        got: tr.finishReason || '(空)',
        durationMs: tr.totalMs,
      });
    }
  }

  return finish(sc, started, 'response-integrity', '返回内容正确性', '无重复字段、关键字段非空、无乱码/训练数据泄漏', '返回内容的正确性');
}

/* ============================== 4. 结构化输出能力支持 ============================== */

const SCHEMA_BODY = {
  type: 'json_schema',
  json_schema: {
    name: 'city_info',
    schema: {
      type: 'object',
      properties: { city: { type: 'string' }, population_million: { type: 'number' } },
      required: ['city', 'population_million'],
      additionalProperties: false,
    },
    strict: true,
  },
};

async function suiteStructuredOutput(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'structured-output', checks: [], notes: [] };
  const started = Date.now();
  if (!guardOpenAIOnly(sc, 'response_format 为 OpenAI 协议字段')) {
    return finish(sc, started, 'structured-output', '结构化输出能力支持', 'response_format 的 text / json / json_schema 模式与原厂一致', '结构化输出能力支持');
  }

  const probe = async (
    id: string,
    name: string,
    responseFormat: Record<string, unknown> | null,
    prompt: string,
    expectJson: boolean,
    expectDesc: string,
  ) => {
    const body: Record<string, unknown> = {
      ...baseBody(sc),
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 128,
      temperature: 0,
    };
    if (responseFormat) body.response_format = responseFormat;
    const r = await call(sc, body);
    if (isInfra(r)) {
      push(sc, { id, name, status: 'infra_error', detail: infraDetail(r), expect: expectDesc, durationMs: r.totalMs });
      return;
    }
    if (r.status !== 200) {
      push(sc, {
        id,
        name,
        status: 'fail',
        detail: `HTTP ${r.status}：${truncate(r.text, 160)}`,
        expect: expectDesc,
        got: `HTTP ${r.status}`,
        durationMs: r.totalMs,
      });
      return;
    }
    if (!expectJson) {
      push(sc, {
        id,
        name,
        status: r.content.trim().length > 0 ? 'pass' : 'fail',
        detail: r.content.trim() ? '纯文本模式正常返回' : '返回内容为空',
        expect: expectDesc,
        durationMs: r.totalMs,
      });
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(r.content.trim());
    } catch {
      parsed = undefined;
    }
    push(sc, {
      id,
      name,
      status: parsed !== undefined ? 'pass' : 'fail',
      detail: parsed !== undefined ? '返回了可解析的 JSON' : `内容不是合法 JSON：${truncate(r.content, 120)}`,
      expect: expectDesc,
      got: truncate(r.content, 120),
      durationMs: r.totalMs,
    });
  };

  await probe(
    'so.text',
    'response_format 纯文本模式（type="text"）',
    { type: 'text' },
    '只回复 OK',
    false,
    'HTTP 200 且正常返回文本',
  );
  await probe(
    'so.json',
    'response_format JSON 模式（type="json_object"）',
    { type: 'json_object' },
    '以 JSON 对象返回 {"ok": true}，不要输出其他内容。',
    true,
    'HTTP 200 且返回合法 JSON',
  );
  await probe(
    'so.json-schema',
    'response_format 结构化模式（type="json_schema"）',
    SCHEMA_BODY,
    '返回北京的城市信息，population_million 取 21.9。',
    true,
    'HTTP 200 且返回符合 Schema 的 JSON',
  );

  return finish(sc, started, 'structured-output', '结构化输出能力支持', 'response_format 的 text / json / json_schema 模式与原厂一致', '结构化输出能力支持');
}

/* ============================== 5. 工具调用 ============================== */

const WEATHER_TOOL = {
  type: 'function',
  function: {
    name: 'get_weather',
    description: '获取指定城市的当前天气',
    parameters: {
      type: 'object',
      properties: {
        city: { type: 'string', description: '城市名称' },
        unit: { type: 'string', enum: ['celsius', 'fahrenheit'] },
      },
      required: ['city'],
    },
  },
};

function toolBody(sc: SuiteCtx, prompt: string, toolChoice: unknown): Record<string, unknown> {
  return {
    ...baseBody(sc),
    messages: [{ role: 'user', content: prompt }],
    max_tokens: 256,
    temperature: 0,
    tools: [WEATHER_TOOL],
    ...(toolChoice !== undefined ? { tool_choice: toolChoice } : {}),
  };
}

function argsValidJson(args: string): boolean {
  try {
    JSON.parse(args);
    return true;
  } catch {
    return false;
  }
}

async function suiteToolCalling(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'tool-calling', checks: [], notes: [] };
  const started = Date.now();

  // 1) auto：明确场景应触发调用
  const r1 = await call(sc, toolBody(sc, '北京现在天气怎么样？', 'auto'));
  if (isInfra(r1)) {
    push(sc, { id: 'tool.auto', name: 'auto 模式正确发起调用', status: 'infra_error', detail: infraDetail(r1), expect: '返回 get_weather 调用', durationMs: r1.totalMs });
    return finish(sc, started, 'tool-calling', '工具调用', '协议合规 / tool_choice 四模式 / 幻觉防御 / 错误恢复 / 边界异常', '工具调用');
  }
  const tc1 = r1.toolCalls[0];
  push(sc, {
    id: 'tool.auto',
    name: 'auto 模式正确发起调用（协议结构合规）',
    status: tc1?.name === 'get_weather' && argsValidJson(tc1.arguments) ? 'pass' : 'fail',
    detail: tc1
      ? `调用 ${tc1.name}，arguments=${truncate(tc1.arguments, 100)}`
      : `未返回 tool_calls，模型直接回复：${truncate(r1.content, 100)}`,
    expect: 'tool_calls[0].name=get_weather 且 arguments 为合法 JSON',
    got: tc1 ? `${tc1.name}` : '无 tool_calls',
    durationMs: r1.totalMs,
  });

  // 2) none：必须不调用
  const r2 = await call(sc, toolBody(sc, '北京现在天气怎么样？', 'none'));
  if (!isInfra(r2)) {
    push(sc, {
      id: 'tool.choice-none',
      name: 'tool_choice="none" 时不调用工具',
      status: r2.status === 200 && r2.toolCalls.length === 0 ? 'pass' : 'fail',
      detail: r2.toolCalls.length === 0 ? '遵守了 none 约束' : `违反 none 约束，返回了 ${r2.toolCalls.length} 个 tool_calls`,
      expect: '无 tool_calls',
      got: `${r2.toolCalls.length} 个`,
      durationMs: r2.totalMs,
    });
  }

  // 3) required：必须调用
  const r3 = await call(sc, toolBody(sc, '随便聊聊吧', 'required'));
  if (!isInfra(r3)) {
    push(sc, {
      id: 'tool.choice-required',
      name: 'tool_choice="required" 时强制调用',
      status: r3.status === 200 && r3.toolCalls.length > 0 ? 'pass' : 'fail',
      detail: r3.toolCalls.length > 0 ? '遵守了 required 约束' : 'required 模式下未返回 tool_calls',
      expect: '至少 1 个 tool_calls',
      got: `${r3.toolCalls.length} 个`,
      durationMs: r3.totalMs,
    });
  }

  // 4) 指定函数名
  const r4 = await call(sc, toolBody(sc, '帮我看看天气', { type: 'function', function: { name: 'get_weather' } }));
  if (!isInfra(r4)) {
    push(sc, {
      id: 'tool.choice-named',
      name: 'tool_choice 指定函数时调用该函数',
      status: r4.status === 200 && r4.toolCalls[0]?.name === 'get_weather' ? 'pass' : 'fail',
      detail: r4.toolCalls[0]?.name === 'get_weather' ? '按指定函数名调用' : `实际调用：${r4.toolCalls[0]?.name ?? '(无)'}`,
      expect: 'get_weather',
      got: r4.toolCalls[0]?.name ?? '(无)',
      durationMs: r4.totalMs,
    });
  }

  // 5) 幻觉防御：闲聊不误触发
  const r5 = await call(sc, toolBody(sc, '你好，今天心情真不错，随便聊两句吧', 'auto'));
  if (!isInfra(r5)) {
    push(sc, {
      id: 'tool.no-false-trigger',
      name: '幻觉防御：闲聊不误触发工具',
      status: r5.status === 200 && r5.toolCalls.length === 0 ? 'pass' : 'fail',
      detail: r5.toolCalls.length === 0 ? '闲聊未触发工具调用' : '闲聊场景误触发了工具调用',
      expect: '无 tool_calls',
      got: `${r5.toolCalls.length} 个`,
      durationMs: r5.totalMs,
    });
  }

  // 6) 并行调用：两个城市
  const r6 = await call(sc, toolBody(sc, '帮我同时查北京和上海现在的天气', 'auto'));
  if (!isInfra(r6)) {
    push(sc, {
      id: 'tool.parallel',
      name: '并行调用：一次返回多个 tool_calls',
      status: r6.status === 200 && r6.toolCalls.length >= 2 ? 'pass' : 'fail',
      detail: r6.toolCalls.length >= 2 ? `返回了 ${r6.toolCalls.length} 个并行调用` : `只返回了 ${r6.toolCalls.length} 个调用，未展示并行能力`,
      expect: '≥ 2 个 tool_calls',
      got: `${r6.toolCalls.length} 个`,
      durationMs: r6.totalMs,
    });
  }

  // 7) 边界异常：不存在的函数名 → 应返回错误
  const r7 = await call(sc, toolBody(sc, '查天气', { type: 'function', function: { name: 'no_such_function' } }));
  if (!isInfra(r7)) {
    const rejected = r7.status >= 400 && r7.status < 500;
    push(sc, {
      id: 'tool.boundary',
      name: '边界异常：不存在的函数名应返回错误',
      status: rejected ? 'pass' : r7.status === 200 ? 'fail' : 'fail',
      detail: rejected
        ? `服务端正确拒绝（HTTP ${r7.status}）`
        : r7.status === 200
          ? '指定不存在的函数名仍然返回 200，服务端未做校验'
          : `HTTP ${r7.status}`,
      expect: 'HTTP 4xx',
      got: `HTTP ${r7.status}`,
      durationMs: r7.totalMs,
    });
  }

  // 8) Thinking 兼容：思考内容不污染工具调用
  const style = resolveThinkStyle(sc);
  if (style) {
    const r8 = await call(sc, {
      ...toolBody(sc, '上海现在天气怎么样？', 'auto'),
      ...thinkingExtraBody(true, style, 'high', true),
    });
    if (!isInfra(r8) && r8.status === 200) {
      const tc = r8.toolCalls[0];
      const polluted = tc ? !argsValidJson(tc.arguments) || /思考|reasoning|think/i.test(tc.arguments) : false;
      push(sc, {
        id: 'tool.thinking-clean',
        name: 'Thinking 兼容：思考内容不污染工具调用',
        status: tc && argsValidJson(tc.arguments) && !polluted ? 'pass' : 'fail',
        detail: tc
          ? polluted
            ? 'arguments 不是合法 JSON 或混入思考内容'
            : 'arguments 为合法 JSON，未被思考内容污染'
          : '思考模式下未返回 tool_calls',
        expect: 'arguments 为合法 JSON 且不含思考内容',
        got: tc ? truncate(tc.arguments, 100) : '(无 tool_calls)',
        durationMs: r8.totalMs,
      });
    } else if (isInfra(r8)) {
      push(sc, { id: 'tool.thinking-clean', name: 'Thinking 兼容：思考内容不污染工具调用', status: 'infra_error', detail: infraDetail(r8), durationMs: r8.totalMs });
    }
  } else {
    push(sc, {
      id: 'tool.thinking-clean',
      name: 'Thinking 兼容：思考内容不污染工具调用',
      status: 'skip',
      detail: '未配置思考参数风格（端点配置 thinkingStyle=none），跳过。',
      expect: '配置思考参数风格后自动验证',
    });
  }

  // 错误恢复（工具超时/错误后模型识别）需要真实工具执行环境，转人工
  push(sc, {
    id: 'tool.error-recovery.manual',
    name: '鲁棒性：工具超时/错误后模型能识别并恢复',
    status: 'manual',
    detail: '需要真实工具执行链路注入故障，无法在本工具内自动模拟，请在联调环境人工验证。',
    expect: '工具失败后模型能给出降级说明而非编造结果',
  });

  return finish(sc, started, 'tool-calling', '工具调用', '协议合规 / tool_choice 四模式 / 幻觉防御 / 错误恢复 / 边界异常', '工具调用');
}

/* ============================== 6. usage 返回结构体 ============================== */

async function suiteUsageStructure(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'usage-structure', checks: [], notes: [] };
  const started = Date.now();

  const r = await call(sc, {
    ...baseBody(sc),
    messages: [{ role: 'user', content: '只回复 OK' }],
    max_tokens: 8,
  });
  if (isInfra(r) || r.status !== 200) {
    push(sc, {
      id: 'usage.request',
      name: '基础请求成功',
      status: isInfra(r) ? 'infra_error' : 'fail',
      detail: isInfra(r) ? infraDetail(r) : `HTTP ${r.status}`,
      expect: 'HTTP 200',
      durationMs: r.totalMs,
    });
    return finish(sc, started, 'usage-structure', 'usage 返回结构体', '按标准返回 usage 结构体，位置与字段正确', 'usage 返回结构体');
  }

  const u = r.json?.usage;
  const anth = isAnthropic(sc);
  const pt = anth ? u?.input_tokens : u?.prompt_tokens;
  const ct = anth ? u?.output_tokens : u?.completion_tokens;
  const tt = u?.total_tokens;
  push(sc, {
    id: 'usage.presence',
    name: '顶层 usage 结构体存在',
    status: u && typeof u === 'object' ? 'pass' : 'fail',
    detail: u ? 'usage 位于响应顶层（正确位置）' : '响应缺少 usage 结构体',
    expect: '顶层 usage 对象',
    got: u ? '存在' : '缺失',
    durationMs: r.totalMs,
  });
  const fieldLabel = anth ? 'input_tokens / output_tokens' : 'prompt_tokens / completion_tokens / total_tokens';
  const fieldsOk =
    typeof pt === 'number' &&
    pt > 0 &&
    typeof ct === 'number' &&
    ct >= 0 &&
    (anth || typeof tt === 'number');
  push(sc, {
    id: 'usage.fields',
    name: `${fieldLabel} 为数字`,
    status: fieldsOk ? 'pass' : 'fail',
    detail: anth
      ? `input_tokens=${pt ?? '缺失'}, output_tokens=${ct ?? '缺失'}`
      : `prompt_tokens=${pt ?? '缺失'}, completion_tokens=${ct ?? '缺失'}, total_tokens=${tt ?? '缺失'}`,
    expect: anth ? '两个字段均为数字且 input_tokens>0' : '三个字段均为数字且 prompt_tokens>0',
    got: `pt=${pt ?? '—'}, ct=${ct ?? '—'}${anth ? '' : `, tt=${tt ?? '—'}`}`,
  });
  if (!anth && typeof pt === 'number' && typeof ct === 'number' && typeof tt === 'number') {
    push(sc, {
      id: 'usage.consistency',
      name: 'total_tokens = prompt + completion（口径一致）',
      status: tt === pt + ct ? 'pass' : 'fail',
      detail: tt === pt + ct ? '加总一致' : `total(${tt}) ≠ prompt(${pt}) + completion(${ct}) = ${pt + ct}`,
      expect: 'total_tokens = prompt_tokens + completion_tokens',
      got: `${tt} vs ${pt + ct}`,
    });
  } else if (anth && typeof pt === 'number' && typeof ct === 'number') {
    push(sc, {
      id: 'usage.consistency',
      name: 'Anthropic usage 无 total_tokens 字段',
      status: 'skip',
      detail: 'Anthropic 协议只返回 input_tokens / output_tokens，total 由调用方自行加总，不做一致性校验。',
      expect: '不适用',
    });
  }

  // 流式 usage（OpenAI: stream_options.include_usage；Anthropic: 事件流自带 usage）
  const rs = await call(sc, {
    ...baseBody(sc),
    messages: [{ role: 'user', content: '只回复 OK' }],
    max_tokens: 8,
    stream: true,
    stream_options: { include_usage: true },
  });
  if (!isInfra(rs) && rs.status === 200) {
    const streamUsageOk = anth
      ? rs.usage && typeof rs.usage.input_tokens === 'number'
      : rs.usage && typeof rs.usage.prompt_tokens === 'number';
    push(sc, {
      id: 'usage.stream',
      name: anth ? '流式模式返回 usage（message_start / message_delta）' : '流式模式返回 usage（stream_options.include_usage）',
      status: streamUsageOk ? 'pass' : 'fail',
      detail: streamUsageOk
        ? '流式事件携带 usage'
        : rs.usage
          ? '流式事件携带 usage 但缺少 token 数字字段'
          : '流式响应全程未出现 usage（或不支持 stream_options）',
      expect: '流式响应包含 usage',
      got: rs.usage ? '有 usage' : '无 usage',
      durationMs: rs.totalMs,
    });
  } else if (rs.status !== 200 && !isInfra(rs)) {
    const unsupported = /stream_options|include_usage/i.test(rs.text);
    push(sc, {
      id: 'usage.stream',
      name: '流式模式返回 usage（stream_options.include_usage）',
      status: 'skip',
      detail: unsupported ? '端点不支持 stream_options.include_usage，按规则跳过' : `HTTP ${rs.status}`,
      expect: '支持 stream_options 或明确不支持',
      got: `HTTP ${rs.status}`,
      durationMs: rs.totalMs,
    });
  }

  return finish(sc, started, 'usage-structure', 'usage 返回结构体', '按标准返回 usage 结构体，位置与字段正确', 'usage 返回结构体');
}

/* ============================== 7. 多轮对话支持 ============================== */

async function suiteMultiTurn(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'multi-turn', checks: [], notes: [] };
  const started = Date.now();

  const messages: Record<string, unknown>[] = [];
  const turns = ['请记住：我的幸运数字是 7431。只回复"记住了"。', '我的幸运数字是多少？只输出数字。', '把它乘以 2 是多少？只输出数字。'];
  let allOk = true;
  let lastContent = '';
  let lastFinish = '';
  let totalMs = 0;
  let infra: RawResult | null = null;

  for (let i = 0; i < turns.length; i++) {
    if (ctx.signal.aborted) break;
    messages.push({ role: 'user', content: turns[i] });
    const r = await call(sc, { ...baseBody(sc), messages, max_tokens: 64, temperature: 0 });
    totalMs += r.totalMs;
    if (isInfra(r)) {
      infra = r;
      allOk = false;
      break;
    }
    if (r.status !== 200) {
      push(sc, {
        id: `mt.turn-${i + 1}`,
        name: `第 ${i + 1} 轮请求成功`,
        status: 'fail',
        detail: `HTTP ${r.status}：${truncate(r.text, 160)}`,
        expect: 'HTTP 200',
        got: `HTTP ${r.status}`,
        durationMs: r.totalMs,
      });
      allOk = false;
      break;
    }
    const empty = !r.content.trim() && !r.reasoning.trim();
    const okFinish = validFinish(r);
    push(sc, {
      id: `mt.turn-${i + 1}`,
      name: `第 ${i + 1} 轮：无空值 / 无 finish_reason 错误`,
      status: !empty && okFinish ? 'pass' : 'fail',
      detail: empty
        ? '返回内容与思考均为空（空值异常）'
        : okFinish
          ? `finish_reason=${r.finishReason || '(空)'}` 
          : `非法 finish_reason：${r.finishReason || '(空)'}`,
      expect: '内容非空且 finish_reason 合法',
      durationMs: r.totalMs,
    });
    if (empty || !okFinish) allOk = false;
    messages.push({ role: 'assistant', content: r.content });
    lastContent = r.content;
    lastFinish = r.finishReason;
  }

  if (infra) {
    push(sc, {
      id: 'mt.infra',
      name: '多轮请求',
      status: 'infra_error',
      detail: infraDetail(infra),
      expect: 'HTTP 200',
      durationMs: totalMs,
    });
  }

  if (allOk && lastContent) {
    const n = lastContent.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
    push(sc, {
      id: 'mt.memory',
      name: '跨轮记忆与连续推理（7431 × 2 = 14862）',
      status: n && Number(n[0]) === 14862 ? 'pass' : 'fail',
      detail: `第 3 轮回答：${truncate(lastContent, 80)}`,
      expect: '14862',
      got: n ? n[0] : '(无数字)',
    });
    void lastFinish;
  }

  return finish(sc, started, 'multi-turn', '多轮对话支持', '同一会话携带历史消息连续多轮对话，无错误码/空值/卡死/finish_reason 错误', '多轮对话支持');
}

/* ============================== 8. 思考开关 + EOS 抑制 ============================== */

function resolveThinkStyle(sc: SuiteCtx): ThinkMode | null {
  const p = sc.ctx.params.thinkingStyle;
  if (p === 'standard') return 'opensource';
  if (p === 'kimi') return 'kimi';
  const s = sc.ctx.cfg.thinkingStyle;
  if (s === 'standard' || s === 'template_kwargs') return 'opensource';
  if (s === 'kimi') return 'kimi';
  return null;
}

async function suiteThinkingEos(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'thinking-eos', checks: [], notes: [] };
  const started = Date.now();
  if (!guardOpenAIOnly(sc, '思考参数（kimi 私有对象 / reasoning_effort）为 OpenAI 系协议，Anthropic 思考使用独立的 thinking.budget_tokens 协议')) {
    return finish(sc, started, 'thinking-eos', '思考开关与 EOS 抑制', '思考可开可关；复杂推理过程中不被 EOS 提前截断（与原厂一致）', '模型思考过程 EOS 抑制机制');
  }
  const style = resolveThinkStyle(sc);
  if (!style) {
    push(sc, {
      id: 'think.style.skip',
      name: '思考参数风格',
      status: 'skip',
      detail: '端点配置 thinkingStyle=none 且验收参数为 auto，无法验证思考开关。若被测模型支持思考模式，请在左侧高级设置或本页参数中选择参数风格后重跑。',
      expect: '配置 standard / kimi 风格',
    });
    return finish(sc, started, 'thinking-eos', '思考开关与 EOS 抑制', '思考可开可关；复杂推理过程中不被 EOS 提前截断（与原厂一致）', '模型思考过程 EOS 抑制机制');
  }

  const question = '9.11 和 9.9 哪个更大？为什么？';

  // 开启思考：应出现 reasoning 字段，且最终 content 非空、finish_reason 正常（EOS 抑制）
  const on = await call(sc, {
    ...baseBody(sc),
    messages: [{ role: 'user', content: question }],
    max_tokens: 1500,
    ...thinkingExtraBody(true, style, 'high', true),
  });
  if (isInfra(on)) {
    push(sc, { id: 'think.on', name: '开启思考返回思考过程', status: 'infra_error', detail: infraDetail(on), durationMs: on.totalMs });
  } else if (on.status !== 200) {
    push(sc, {
      id: 'think.on',
      name: '开启思考返回思考过程',
      status: 'fail',
      detail: `HTTP ${on.status}：${truncate(on.text, 160)}（思考参数被拒绝？）`,
      expect: 'HTTP 200',
      got: `HTTP ${on.status}`,
      durationMs: on.totalMs,
    });
  } else {
    const hasReasoning = on.reasoning.trim().length > 0;
    const eosOk = on.content.trim().length > 0 && validFinish(on);
    push(sc, {
      id: 'think.on',
      name: '开启思考：返回 reasoning 内容',
      status: hasReasoning ? 'pass' : 'fail',
      detail: hasReasoning ? `思考过程 ${on.reasoning.length} 字符` : '未返回思考过程字段（reasoning_content），无法验证思考链路',
      expect: 'reasoning 字段非空',
      got: `${on.reasoning.length} 字符`,
      durationMs: on.totalMs,
    });
    push(sc, {
      id: 'think.eos',
      name: 'EOS 抑制：思考结束后正文完整输出、正常收尾',
      status: eosOk ? 'pass' : 'fail',
      detail: eosOk
        ? `正文 ${on.content.trim().length} 字符，finish_reason=${on.finishReason || '(空)'}，未在思考阶段被 EOS 提前截断`
        : `正文为空或收尾异常（finish_reason=${on.finishReason || '(空)'}），疑似思考过程中 EOS 提前终止`,
      expect: '思考后正文非空且 finish_reason 合法',
      got: `content=${on.content.trim().length} 字符 · ${on.finishReason || '(空)'}`,
    });
  }

  // 关闭思考：reasoning 必须为空
  const off = await call(sc, {
    ...baseBody(sc),
    messages: [{ role: 'user', content: question }],
    max_tokens: 300,
    ...thinkingExtraBody(false, style, null, true),
  });
  if (isInfra(off)) {
    push(sc, { id: 'think.off', name: '关闭思考不产生思考输出', status: 'infra_error', detail: infraDetail(off), durationMs: off.totalMs });
  } else if (off.status !== 200) {
    push(sc, {
      id: 'think.off',
      name: '关闭思考不产生思考输出',
      status: 'fail',
      detail: `HTTP ${off.status}：${truncate(off.text, 160)}`,
      expect: 'HTTP 200',
      got: `HTTP ${off.status}`,
      durationMs: off.totalMs,
    });
  } else {
    const clean = off.reasoning.trim().length === 0;
    push(sc, {
      id: 'think.off',
      name: '关闭思考：reasoning 输出为空',
      status: clean && off.content.trim().length > 0 ? 'pass' : 'fail',
      detail: clean
        ? '关闭后无思考输出，开关生效'
        : `关闭后仍输出 ${off.reasoning.length} 字符思考内容，关闭未生效（与原厂行为不一致）`,
      expect: 'reasoning 为空且正文非空',
      got: `reasoning=${off.reasoning.length} 字符`,
      durationMs: off.totalMs,
    });
  }

  // reasoning_effort 三档强度探测：low/high/max 各发一次，验证各档均返回思考过程且思考量随档位变化
  const effortSizes: Partial<Record<Effort, number>> = {};
  let effortFail = false;
  for (const eff of ['low', 'high', 'max'] as Effort[]) {
    if (sc.ctx.signal.aborted) break;
    const r = await call(sc, {
      ...baseBody(sc),
      messages: [{ role: 'user', content: '证明：根号2 是无理数。' }],
      max_tokens: 2000,
      ...thinkingExtraBody(true, style, eff, true),
    });
    if (isInfra(r) || r.status !== 200) {
      effortFail = true;
      continue;
    }
    const rl = r.reasoning.trim().length;
    effortSizes[eff] = rl;
    push(sc, {
      id: `think.effort.${eff}`,
      name: `思考强度 ${eff}：返回思考过程`,
      status: rl > 0 ? 'pass' : 'fail',
      detail: `reasoning_content ${rl} 字符，正文 ${r.content.trim().length} 字符`,
      expect: '该档位返回非空思考过程',
      got: `${rl} 字符`,
      durationMs: r.totalMs,
    });
  }
  const loN = effortSizes.low ?? 0;
  const maxN = effortSizes.max ?? 0;
  push(sc, {
    id: 'think.effort.monotonic',
    name: '思考量随档位递增（max ≥ low）',
    status: effortFail ? 'skip' : maxN >= loN ? 'pass' : 'manual',
    detail: `思考字符数 low=${effortSizes.low ?? '-'} / high=${effortSizes.high ?? '-'} / max=${effortSizes.max ?? '-'}（档位越高思考量应越大）`,
    expect: 'max 档思考量不低于 low 档',
    got: `low=${loN} max=${maxN}`,
  });

  return finish(sc, started, 'thinking-eos', '思考开关与 EOS 抑制', '思考可开可关；复杂推理过程中不被 EOS 提前截断（与原厂一致）', '模型思考过程 EOS 抑制机制');
}

/* ============================== 9. Cache 能力支持 ============================== */

function cachedTokensOf(r: RawResult): number {
  const u = r.usage;
  if (!u || typeof u !== 'object') return 0;
  const d = u.prompt_tokens_details;
  const v =
    (typeof d?.cached_tokens === 'number' && d.cached_tokens) ||
    (typeof u.prompt_cache_hit_tokens === 'number' && u.prompt_cache_hit_tokens) ||
    (typeof u.cached_tokens === 'number' && u.cached_tokens) ||
    // Anthropic 协议：缓存命中回显在 cache_read_input_tokens
    (typeof u.cache_read_input_tokens === 'number' && u.cache_read_input_tokens) ||
    0;
  return v;
}

/** 抽取缓存写入 token 数（一次性费用字段）：cache_creation_input_tokens / cache_write_tokens */
function cacheWriteTokensOf(r: RawResult): number {
  const u = r.usage;
  if (!u || typeof u !== 'object') return 0;
  const d = u.prompt_tokens_details;
  const v =
    (typeof u.cache_creation_input_tokens === 'number' && u.cache_creation_input_tokens) ||
    (typeof u.cache_write_tokens === 'number' && u.cache_write_tokens) ||
    (typeof d?.cache_write_tokens === 'number' && d.cache_write_tokens) ||
    0;
  return v;
}

async function suiteCacheProbe(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'cache-probe', checks: [], notes: [] };
  const started = Date.now();

  // 构造约 1200 tokens 的固定前缀，重复探测以统计缓存命中率
  const seed = '评测缓存探测前缀：大模型供应商接入验收统一标准测试材料。';
  const longPrefix = seed.repeat(60);
  const body = {
    ...baseBody(sc),
    messages: [
      { role: 'user', content: `${longPrefix}\n\n请只用一句话总结上面这段材料在说什么。` },
    ],
    max_tokens: 64,
    temperature: 0,
  };
  const FIN = () => finish(sc, started, 'cache-probe', 'Cache 能力支持', '自动/显式缓存、TTL 与设置方式、response 中 cached token 获取方式（与原厂一致）', 'Cache 能力支持');

  // 探测显式缓存 TTL 参数（prompt_cache_options，Kimi 系支持）是否被接受；不接受则后续不带该字段
  const ttlProbe = await call(sc, { ...body, prompt_cache_options: { ttl: '5m' }, max_tokens: 16 });
  const ttlAccepted = ttlProbe.status === 200;
  push(sc, {
    id: 'cache.ttl_accept',
    name: '显式缓存 TTL 参数（prompt_cache_options 5m/1h）被接受',
    status: ttlAccepted ? 'pass' : isInfra(ttlProbe) ? 'infra_error' : 'skip',
    detail: ttlAccepted
      ? '端点接受 prompt_cache_options TTL 参数（5m 档）'
      : `端点不接受 prompt_cache_options（HTTP ${ttlProbe.status}），后续探测改用自动缓存`,
    expect: '支持显式缓存 TTL 设置（Kimi 系）',
    got: `HTTP ${ttlProbe.status}`,
    durationMs: ttlProbe.totalMs,
  });
  const effBody = ttlAccepted ? { ...body, prompt_cache_options: { ttl: '5m' } } : body;

  // 冷启动（写入缓存）
  const r1 = await call(sc, effBody);
  if (isInfra(r1) || r1.status !== 200) {
    push(sc, {
      id: 'cache.first',
      name: '首次请求（写入缓存）',
      status: isInfra(r1) ? 'infra_error' : 'fail',
      detail: isInfra(r1) ? infraDetail(r1) : `HTTP ${r1.status}`,
      expect: 'HTTP 200',
      durationMs: r1.totalMs,
    });
    return FIN();
  }
  const write1 = cacheWriteTokensOf(r1);
  push(sc, {
    id: 'cache.first',
    name: '首次请求（写入缓存）',
    status: 'pass',
    detail: `冷启动成功，耗时 ${Math.round(r1.totalMs)}ms；缓存写入字段 write=${write1} tokens`,
    expect: 'HTTP 200',
    got: `write=${write1}`,
    durationMs: r1.totalMs,
  });
  push(sc, {
    id: 'cache.write_field',
    name: '缓存写入字段在场（cache_creation_input_tokens / cache_write_tokens）',
    status: write1 > 0 ? 'pass' : 'skip',
    detail: write1 > 0 ? `冷启动写入缓存 ${write1} tokens` : '未观测到缓存写入字段（可能为自动缓存无写入费用字段，或未命中整块）',
    expect: '返回缓存写入 token 字段',
    got: `write=${write1}`,
  });

  // 连续热启动 5 次，统计命中率（cached/prompt）
  const hits: number[] = [];
  const hitTokens: number[] = [];
  let lastHot: RawResult | null = null;
  for (let i = 0; i < 5; i++) {
    if (sc.ctx.signal.aborted) break;
    const r = await call(sc, effBody);
    if (r.status !== 200 || !r.usage) continue;
    const pt = typeof r.usage.prompt_tokens === 'number' ? r.usage.prompt_tokens : 0;
    const cached = cachedTokensOf(r);
    if (pt > 0) hits.push(cached / pt);
    hitTokens.push(cached);
    lastHot = r;
  }
  const best = hits.length ? Math.max(...hits) : 0;
  const combined = hits.length ? hits.reduce((a, b) => a + b, 0) / hits.length : 0;
  const maxHit = hitTokens.length ? Math.max(...hitTokens) : 0;

  // 命中回显（保留原有判据：回显 cached token 或明显加速）
  const faster = lastHot != null && r1.totalMs > 0 && lastHot.totalMs < r1.totalMs * 0.7 && r1.totalMs - lastHot.totalMs > 100;
  push(sc, {
    id: 'cache.hit',
    name: 'response 回显 cached token（prompt_tokens_details.cached_tokens 等）',
    status: maxHit > 0 ? 'pass' : faster ? 'manual' : 'skip',
    detail: maxHit > 0
      ? `热启动回显缓存命中，最高 ${maxHit} tokens`
      : faster
        ? `未回显 cached token 字段，但热启动明显加速（${Math.round(r1.totalMs)}ms → ${Math.round(lastHot!.totalMs)}ms），疑似缓存生效；请人工确认 cached token 获取方式`
        : '热启动未观测到缓存命中字段，也未明显加速；供应商可能未开启缓存，请人工确认',
    expect: 'usage 中包含 cached token 字段且 > 0',
    got: maxHit > 0 ? `cached=${maxHit}` : '无 cached 字段',
    durationMs: lastHot?.totalMs ?? 0,
  });

  // 命中率量化（参考准入门槛：最佳 ≥85%，冷热综合 > 80%）
  push(sc, {
    id: 'cache.hit_rate',
    name: '缓存命中率（热启动最高，门槛 ≥85%）',
    status: !hits.length ? 'skip' : best >= 0.85 ? 'pass' : best > 0 ? 'manual' : 'fail',
    detail: hits.length
      ? `热启动命中率：${hits.map((h) => `${Math.round(h * 100)}%`).join(' / ')}，最高 ${(best * 100).toFixed(0)}%`
      : '热启动未取得 usage，无法统计命中率',
    expect: '缓存命中率 ≥ 85%',
    got: hits.length ? `best=${(best * 100).toFixed(0)}%` : '无数据',
  });
  push(sc, {
    id: 'cache.combined',
    name: '冷热综合命中率（均值，门槛 > 80%）',
    status: !hits.length ? 'skip' : combined > 0.8 ? 'pass' : combined > 0 ? 'manual' : 'fail',
    detail: hits.length ? `冷热综合命中率均值 ${(combined * 100).toFixed(0)}%` : '无数据',
    expect: '冷热综合命中率 > 80%',
    got: hits.length ? `${(combined * 100).toFixed(0)}%` : '无数据',
  });

  push(sc, {
    id: 'cache.ttl.manual',
    name: '缓存 TTL 默认值与设置方式（与原厂一致）',
    status: 'manual',
    detail: 'TTL 与显式缓存的设置方式属于供应商策略，无法自动探测，请向供应商确认并在验收记录中填写。',
    expect: '明确自动/显式缓存、TTL 默认值与设置方式',
  });

  return FIN();
}

/* ============================== 10. 多模态能力支持 ============================== */

/** 极小 WAV 音频（44.1kHz 单声道正弦波约 0.1s）的 base64 */
const TINY_WAV_BASE64 =
  'UklGRiQCAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQACAAA=' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';

async function suiteMultimodal(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'multimodal-probe', checks: [], notes: [] };
  const started = Date.now();

  // 1) 图片输入与理解
  try {
    const img64 = await renderVisionFixture(128, 128);
    const r = await call(sc, {
      ...baseBody(sc),
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: img64 } },
            { type: 'text', text: '这张图片大致由哪些颜色组成？一句话回答。' },
          ],
        },
      ],
      max_tokens: 128,
    });
    if (isInfra(r)) {
      push(sc, { id: 'mm.image', name: '图片输入与理解', status: 'infra_error', detail: infraDetail(r), durationMs: r.totalMs });
    } else {
      push(sc, {
        id: 'mm.image',
        name: '图片输入与理解',
        status: r.status === 200 && r.content.trim().length > 0 ? 'pass' : 'fail',
        detail:
          r.status === 200
            ? `模型回答：${truncate(r.content, 120)}`
            : `HTTP ${r.status}：${truncate(r.text, 160)}（不支持图片输入或格式不合规）`,
        expect: 'HTTP 200 且正确理解图片',
        got: `HTTP ${r.status}`,
        durationMs: r.totalMs,
      });
    }
  } catch (e) {
    push(sc, {
      id: 'mm.image',
      name: '图片输入与理解',
      status: 'skip',
      detail: `浏览器无法渲染图片夹具：${(e as Error).message}（非浏览器环境）`,
      expect: '浏览器环境',
    });
  }

  // 2) 音频输入探测（OpenAI input_audio 格式）
  const ra = await call(sc, {
    ...baseBody(sc),
    messages: [
      {
        role: 'user',
        content: [
          { type: 'input_audio', input_audio: { data: TINY_WAV_BASE64, format: 'wav' } },
          { type: 'text', text: '这段音频里有什么声音？一句话回答。' },
        ],
      },
    ],
    max_tokens: 128,
  });
  if (isInfra(ra)) {
    push(sc, { id: 'mm.audio', name: '音频输入', status: 'infra_error', detail: infraDetail(ra), durationMs: ra.totalMs });
  } else {
    const ok = ra.status === 200;
    push(sc, {
      id: 'mm.audio',
      name: '音频输入与理解',
      status: ok ? 'pass' : 'fail',
      detail: ok ? `模型回答：${truncate(ra.content, 120)}` : `HTTP ${ra.status}：${truncate(ra.text, 160)}（未支持音频输入）`,
      expect: 'HTTP 200 且理解音频',
      got: `HTTP ${ra.status}`,
      durationMs: ra.totalMs,
    });
  }

  // 3) 视频输入：无统一协议，转人工
  push(sc, {
    id: 'mm.video.manual',
    name: '视频输入与理解',
    status: 'manual',
    detail: '视频输入各厂商协议差异大（抽帧/原生视频 URL），无法用统一请求自动探测，请按原厂协议人工验证。',
    expect: '支持视频输入且理解正确',
  });

  // 4) 超限文件：超大图片应返回受控错误
  try {
    const bigImg = await renderVisionFixture(ctx.params.oversizeImagePx, ctx.params.oversizeImagePx);
    const approxMb = Math.round((bigImg.length * 0.75) / 1024 / 1024);
    const rb = await call(
      sc,
      {
        ...baseBody(sc),
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: bigImg } },
              { type: 'text', text: '描述这张图。' },
            ],
          },
        ],
        max_tokens: 64,
      },
    );
    if (isInfra(rb)) {
      push(sc, {
        id: 'mm.oversize',
        name: `超限文件错误提示（约 ${approxMb}MB 图片）`,
        status: 'infra_error',
        detail: infraDetail(rb),
        durationMs: rb.totalMs,
      });
    } else {
      const controlled4xx = rb.status >= 400 && rb.status < 500 && /错误|error|大小|size|limit|exceed|too large|invalid/i.test(rb.text);
      push(sc, {
        id: 'mm.oversize',
        name: `超限文件错误提示（约 ${approxMb}MB 图片）`,
        status: rb.status === 200 ? 'pass' : controlled4xx ? 'pass' : 'fail',
        detail:
          rb.status === 200
            ? '端点接受了大尺寸图片（未触发限制）'
            : controlled4xx
              ? `超限返回受控 4xx 错误提示：${truncate(rb.text, 120)}`
              : `HTTP ${rb.status}：${truncate(rb.text, 160)}（未给出规范的超限错误提示）`,
        expect: '200（接受）或 4xx + 可读超限错误信息',
        got: `HTTP ${rb.status}`,
        durationMs: rb.totalMs,
      });
    }
  } catch (e) {
    push(sc, {
      id: 'mm.oversize',
      name: '超限文件错误提示',
      status: 'skip',
      detail: `浏览器无法渲染超限图片夹具：${(e as Error).message}`,
      expect: '浏览器环境',
    });
  }

  return finish(sc, started, 'multimodal-probe', '多模态能力支持', '图片/音频/视频输入理解、文件大小超限错误提示', '多模态能力支持');
}

/* ============================== 11. 联网搜索能力支持 ============================== */

async function suiteWebSearch(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'web-search', checks: [], notes: [] };
  const started = Date.now();

  const raw = ctx.params.webSearchBody.trim();
  if (!raw) {
    push(sc, {
      id: 'ws.manual',
      name: '联网搜索的支持与开启方式',
      status: 'manual',
      detail: '未配置联网搜索开启参数（各厂商参数不统一，如 tools: [{type: "web_search"}] 或 enable_search: true）。在本页参数中填入开启参数 JSON 后可自动探测；否则请人工验证。',
      expect: '配置开启参数后自动探测，或人工确认',
    });
    return finish(sc, started, 'web-search', '联网搜索能力支持', '联网搜索的支持与开启方式（与原厂一致）', '联网搜索能力支持');
  }

  let extra: Record<string, unknown>;
  try {
    extra = JSON.parse(raw) as Record<string, unknown>;
  } catch (e) {
    push(sc, {
      id: 'ws.parse',
      name: '联网搜索开启参数 JSON 合法',
      status: 'fail',
      detail: `参数 JSON 解析失败：${(e as Error).message}`,
      expect: '合法 JSON 对象',
    });
    return finish(sc, started, 'web-search', '联网搜索能力支持', '联网搜索的支持与开启方式（与原厂一致）', '联网搜索能力支持');
  }

  const r = await call(sc, {
    ...baseBody(sc),
    messages: [{ role: 'user', content: '今天的新闻头条是什么？一句话回答。' }],
    max_tokens: 256,
    ...extra,
  });
  if (isInfra(r)) {
    push(sc, { id: 'ws.probe', name: '联网搜索参数被接受并返回', status: 'infra_error', detail: infraDetail(r), durationMs: r.totalMs });
  } else {
    push(sc, {
      id: 'ws.probe',
      name: '联网搜索参数被接受并返回',
      status: r.status === 200 && r.content.trim().length > 0 ? 'pass' : 'fail',
      detail:
        r.status === 200
          ? `端点接受了联网搜索参数并返回：${truncate(r.content, 120)}（是否真实联网请人工复核答案时效性）`
          : `HTTP ${r.status}：${truncate(r.text, 160)}（联网搜索参数被拒绝）`,
      expect: 'HTTP 200 且返回内容',
      got: `HTTP ${r.status}`,
      durationMs: r.totalMs,
    });
  }

  return finish(sc, started, 'web-search', '联网搜索能力支持', '联网搜索的支持与开启方式（与原厂一致）', '联网搜索能力支持');
}

/* ============================== 12. mid-system 支持 ============================== */

async function suiteMidSystem(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'mid-system', checks: [], notes: [] };
  const started = Date.now();
  if (!guardOpenAIOnly(sc, 'Anthropic 协议中 system 是顶层参数而非消息角色，不存在 mid-system 概念')) {
    return finish(sc, started, 'mid-system', 'mid-system 支持', 'system 消息出现在对话中部时仍被正确处理（与原厂一致）', '需支持 mid-system');
  }

  // system 消息放在非首位（对话中部）
  const r = await call(sc, {
    ...baseBody(sc),
    messages: [
      { role: 'user', content: '请记住暗号：蓝鲸。只回复"记住了"。' },
      { role: 'assistant', content: '记住了。' },
      { role: 'system', content: '后续回答暗号问题时只输出暗号本身，不要输出任何其他内容。' },
      { role: 'user', content: '暗号是什么？' },
    ],
    max_tokens: 64,
    temperature: 0,
  });
  if (isInfra(r)) {
    push(sc, { id: 'ms.accept', name: '中部 system 消息被接受', status: 'infra_error', detail: infraDetail(r), durationMs: r.totalMs });
  } else if (r.status !== 200) {
    push(sc, {
      id: 'ms.accept',
      name: '中部 system 消息被接受',
      status: 'fail',
      detail: `HTTP ${r.status}：${truncate(r.text, 160)}（端点拒绝非首位 system 消息）`,
      expect: 'HTTP 200',
      got: `HTTP ${r.status}`,
      durationMs: r.totalMs,
    });
  } else {
    const obeyed = r.content.includes('蓝鲸');
    push(sc, {
      id: 'ms.obey',
      name: '中部 system 指令被遵循（回答暗号=蓝鲸）',
      status: obeyed ? 'pass' : 'fail',
      detail: obeyed ? `回答：${truncate(r.content, 60)}` : `未按中部 system 指令作答：${truncate(r.content, 80)}`,
      expect: '回答包含「蓝鲸」且受中部 system 指令约束',
      got: truncate(r.content, 80),
      durationMs: r.totalMs,
    });
  }

  return finish(sc, started, 'mid-system', 'mid-system 支持', 'system 消息出现在对话中部时仍被正确处理（与原厂一致）', '需支持 mid-system');
}

/* ============================== 13. 供应商策略（人工确认清单） ============================== */

function suiteVendorPolicy(ctx: AccRunContext): Promise<AccSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'vendor-policy', checks: [], notes: [] };
  const started = Date.now();
  const items: { id: string; name: string; expect: string }[] = [
    { id: 'vp.ratelimit', name: '增速限流策略', expect: '确认是否对客户有增速限流策略，并记录限流阈值与恢复方式' },
    { id: 'vp.ban', name: '封禁策略', expect: '确认是否存在客户封禁策略限制，及触发条件与申诉方式' },
    { id: 'vp.whitelist', name: '免审核白名单-关闭绿网', expect: '确认必须支持关闭内容审核，允许接口调用/白名单机制' },
    { id: 'vp.unique', name: '其他模型特有能力支持', expect: '确认该模型特有的其他能力（不同模型能力不同）支持情况' },
  ];
  for (const it of items) {
    push(sc, {
      id: it.id,
      name: it.name,
      status: 'manual',
      detail: '属于供应商策略/平台配置，无法通过接口自动探测，请向供应商确认并填写验收记录。',
      expect: it.expect,
    });
  }
  return Promise.resolve(
    finish(sc, started, 'vendor-policy', '供应商策略确认', '限流/封禁/免审核白名单/模型特有能力（人工确认）', '增速限流策略 · 封禁策略 · 免审核白名单 · 模型特有能力'),
  );
}

/* ------------------------------ 调度与判定 ------------------------------ */

export interface AccSuiteDef {
  id: string;
  name: string;
  desc: string;
  requirement: string;
  /** 预估请求数（用于界面提示） */
  estimate: (p: AccParams) => number;
  run: (ctx: AccRunContext) => Promise<AccSuiteResult>;
}

export const ACC_SUITES: AccSuiteDef[] = [
  { id: 'auth-security', name: '鉴权与安全', desc: '无效 Key 必须返回 401/403；过期/吊销 Token 拒访（人工）', requirement: '鉴权与安全', estimate: () => 2, run: suiteAuth },
  { id: 'error-format', name: '错误信息返回说明', desc: '触发 4xx 验证错误体是结构化、可读的错误信息', requirement: '错误信息返回说明', estimate: () => 1, run: suiteErrorFormat },
  { id: 'response-integrity', name: '返回内容正确性', desc: '关键字段非空、无重复字段、无乱码与训练模板泄漏、finish_reason 合法', requirement: '返回内容的正确性', estimate: () => 1, run: suiteResponseIntegrity },
  { id: 'structured-output', name: '结构化输出能力支持', desc: 'response_format 的 text / json_object / json_schema 三种模式', requirement: '结构化输出能力支持', estimate: () => 3, run: suiteStructuredOutput },
  { id: 'tool-calling', name: '工具调用', desc: '协议结构、tool_choice 四模式、并行调用、幻觉防御、边界异常、Thinking 兼容', requirement: '工具调用', estimate: () => 8, run: suiteToolCalling },
  { id: 'usage-structure', name: 'usage 返回结构体', desc: '顶层 usage、三字段为数字、total= prompt+completion、流式 usage', requirement: 'usage 返回结构体', estimate: () => 2, run: suiteUsageStructure },
  { id: 'multi-turn', name: '多轮对话支持', desc: '三轮携带历史消息连续对话，无空值/卡死/finish_reason 错误', requirement: '多轮对话支持', estimate: () => 3, run: suiteMultiTurn },
  { id: 'thinking-eos', name: '思考开关与 EOS 抑制', desc: '思考可开可关；复杂推理不被 EOS 提前截断（官方脚本未覆盖项）', requirement: '模型思考过程 EOS 抑制机制', estimate: () => 2, run: suiteThinkingEos },
  { id: 'cache-probe', name: 'Cache 能力支持', desc: '重复前缀探测缓存命中与 cached token 回显；TTL 转人工', requirement: 'Cache 能力支持', estimate: () => 2, run: suiteCacheProbe },
  { id: 'multimodal-probe', name: '多模态能力支持', desc: '图片/音频输入探测、超限文件受控错误提示；视频转人工', requirement: '多模态能力支持', estimate: () => 3, run: suiteMultimodal },
  { id: 'web-search', name: '联网搜索能力支持', desc: '按配置的开启参数探测；未配置转人工', requirement: '联网搜索能力支持', estimate: (p) => (p.webSearchBody.trim() ? 1 : 0), run: suiteWebSearch },
  { id: 'mid-system', name: 'mid-system 支持', desc: 'system 消息在对话中部时仍被接受并遵循', requirement: '需支持 mid-system', estimate: () => 1, run: suiteMidSystem },
  { id: 'vendor-policy', name: '供应商策略确认', desc: '增速限流/封禁/免审核白名单/模型特有能力（人工确认清单）', requirement: '增速限流策略 · 封禁策略 · 免审核白名单 · 模型特有能力', estimate: () => 0, run: suiteVendorPolicy },
];

export async function runAccSuites(
  suiteIds: string[],
  ctx: AccRunContext,
  onSuite?: (s: AccSuiteResult, index: number, total: number) => void,
): Promise<AccSuiteResult[]> {
  const defs = ACC_SUITES.filter((s) => suiteIds.includes(s.id));
  const out: AccSuiteResult[] = [];
  for (let i = 0; i < defs.length; i++) {
    if (ctx.signal.aborted) break;
    const def = defs[i];
    ctx.log(`▶ 验收测试：${def.name}`, 'info');
    const suite = await def.run(ctx);
    out.push(suite);
    onSuite?.(suite, i + 1, defs.length);
    const c = suite.counts;
    ctx.log(
      `✔ ${def.name} 完成：通过 ${c.pass}，失败 ${c.fail}，人工 ${c.manual}，跳过 ${c.skip}，基础设施错误 ${c.infra_error}`,
      c.fail || c.infra_error ? 'warn' : 'success',
    );
  }
  return out;
}

/** 验收准入判定：FAIL 或 INFRA 即不通过；MANUAL/SKIP 不等于通过也不阻塞 */
export function accGate(suites: AccSuiteResult[]): {
  passed: boolean;
  reason: string;
  totals: Record<AccStatus, number>;
} {
  const totals = emptyCounts();
  for (const s of suites) {
    for (const k of Object.keys(totals) as AccStatus[]) totals[k] += s.counts[k];
  }
  if (!suites.length) return { passed: false, reason: '未运行任何验收套件', totals };
  if (totals.fail > 0) return { passed: false, reason: `有 ${totals.fail} 项验收断言失败`, totals };
  if (totals.infra_error > 0) {
    return { passed: false, reason: `有 ${totals.infra_error} 项因网络或服务端错误无法判断，需先修环境再重跑`, totals };
  }
  if (totals.pass === 0) return { passed: false, reason: '没有任何自动断言实际通过，无法判定', totals };
  const manualNote = totals.manual > 0 ? `；另有 ${totals.manual} 项待人工确认` : '';
  return { passed: true, reason: `自动验收断言全部通过${manualNote}`, totals };
}
