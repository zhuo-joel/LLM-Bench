// KVV 预检套件：与 MoonshotAI/Kimi-Vendor-Verifier 的 pytest 套件逐条对应。
//   params            ← tests/params/test_params.py
//   tool-schema       ← tests/tool_call_json_schema/
//   toolcall-reject   ← tests/toolcall_reject_cases/
//   k3-features       ← tests/k3_features/
//   prompt-tokens     ← tests/prompt_tokens/

import { rawChat, thinkingExtraBody, tokenField } from './raw';
import type { Effort, RawResult, ThinkMode, TokenParam } from './raw';
import {
  classifyCase,
  KVV_TOOL_NAME,
  validateArguments,
  wrapSchemaAsParameterProperty,
  isObjectParameterSchema,
} from './walle';
import type { GoCase, WalleCase } from './walle';
import { KVV_GO_CASES, KVV_PROMPT_TOKEN_CASES, KVV_REJECT_CASES, KVV_WALLE_CASES } from './data';
import { renderVisionFixture } from './vision';
import type { EndpointConfig, LogLevel } from '../types';

/** KVV 官方使用的状态语义 */
export type KvvStatus = 'pass' | 'fail' | 'skip' | 'blocked' | 'infra_error';

export interface KvvCheck {
  id: string;
  name: string;
  status: KvvStatus;
  detail: string;
  /** 请求模式 */
  mode?: 'non-stream' | 'stream';
  httpStatus?: number;
  /** 期望行为描述 */
  expect?: string;
  /** 实际观测 */
  got?: string;
  /** 原始响应片段，便于排查 */
  raw?: string;
  durationMs: number;
}

export interface KvvSuiteResult {
  id: string;
  name: string;
  desc: string;
  /** 对应 KVV 仓库路径 */
  source: string;
  durationMs: number;
  checks: KvvCheck[];
  counts: Record<KvvStatus, number>;
  notes: string[];
}

export interface KvvParams {
  /** 思考参数格式：kimi 官方 / opensource（vLLM、SGLang、KTransformers） */
  thinkMode: ThinkMode;
  /** 输出上限使用的线上参数名 */
  tokenParam: TokenParam;
  /** 是否启用 reasoning_effort / thinking.effort（K3 系列） */
  enableThinkingEffort: boolean;
  /** 工具 Schema 套件是否开启思考模式 */
  schemaThinking: boolean;
  /** 工具 Schema 套件最大用例数（221 个全跑很慢） */
  schemaMaxCases: number;
  /** 工具 Schema 套件是否同时跑流式与非流式 */
  schemaBothModes: boolean;
  /** 工具 Schema 套件的输出上限 */
  schemaMaxTokens: number;
  /** prompt token 套件最大用例数 */
  tokenMaxCases: number;
  /** prompt token 套件是否包含视觉用例 */
  tokenIncludeVision: boolean;
  /** k3 特性套件是否跑「应当被拒绝」的负例 */
  featuresNegative: boolean;
}

export interface KvvRunContext {
  cfg: EndpointConfig;
  params: KvvParams;
  signal: AbortSignal;
  log: (msg: string, level?: LogLevel) => void;
  onCheck?: (suiteId: string, check: KvvCheck) => void;
}

function emptyCounts(): Record<KvvStatus, number> {
  return { pass: 0, fail: 0, skip: 0, blocked: 0, infra_error: 0 };
}

function truncate(s: string, n = 300): string {
  const v = (s || '').replace(/\n/g, '\\n');
  return v.length <= n ? v : `${v.slice(0, n - 3)}...`;
}

/** 基础设施类错误：不能算作契约失败 */
function isInfra(r: RawResult): boolean {
  if (!r.reached) return true;
  if (r.status === 429 || r.status >= 500) return true;
  return false;
}

function infraDetail(r: RawResult): string {
  if (!r.reached) return r.networkError || '网络层失败';
  return `HTTP ${r.status}：${truncate(r.text, 200)}`;
}

interface SuiteCtx {
  ctx: KvvRunContext;
  suiteId: string;
  checks: KvvCheck[];
  notes: string[];
}

function push(sc: SuiteCtx, c: Omit<KvvCheck, 'durationMs'> & { durationMs?: number }): void {
  const check: KvvCheck = { ...c, durationMs: c.durationMs ?? 0 };
  sc.checks.push(check);
  sc.ctx.onCheck?.(sc.suiteId, check);
}

async function call(
  sc: SuiteCtx,
  body: Record<string, unknown> | string,
): Promise<RawResult> {
  return rawChat(sc.ctx.cfg, {
    rawBody: typeof body === 'string' ? body : undefined,
    body: typeof body === 'string' ? undefined : body,
    signal: sc.ctx.signal,
  });
}

/* ============================== 1. 参数约束 ============================== */

interface ParamSpec {
  name: string;
  thinkDefault: unknown;
  nonThinkDefault: unknown;
  wrongValue: unknown;
}

/** 与 KVV IMMUTABLE_PARAMS 完全一致 */
const IMMUTABLE_PARAMS: ParamSpec[] = [
  { name: 'temperature', thinkDefault: 0.6, nonThinkDefault: 0.6, wrongValue: 1.1 },
  { name: 'temperature', thinkDefault: 0.0, nonThinkDefault: 0.6, wrongValue: 2.0 },
  { name: 'temperature', thinkDefault: 1.0, nonThinkDefault: 0.6, wrongValue: -0.1 },
  { name: 'top_p', thinkDefault: 0.95, nonThinkDefault: 0.95, wrongValue: 0.8 },
  { name: 'presence_penalty', thinkDefault: 0, nonThinkDefault: 0, wrongValue: 0.5 },
  { name: 'frequency_penalty', thinkDefault: 0, nonThinkDefault: 0, wrongValue: 0.5 },
  { name: 'n', thinkDefault: 1, nonThinkDefault: 1, wrongValue: 2 },
];

const PARAM_PROMPT = "Say 'OK' and nothing else.";

async function paramRequest(
  sc: SuiteCtx,
  thinking: boolean,
  extra: Record<string, unknown>,
): Promise<RawResult> {
  const { params } = sc.ctx;
  return call(sc, {
    model: sc.ctx.cfg.model,
    messages: [{ role: 'user', content: PARAM_PROMPT }],
    ...thinkingExtraBody(thinking, params.thinkMode, 'max', params.enableThinkingEffort),
    ...extra,
  });
}

async function suiteParams(ctx: KvvRunContext): Promise<KvvSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'params', checks: [], notes: [] };
  const started = Date.now();
  const { params } = ctx;

  if (params.thinkMode === 'opensource') {
    push(sc, {
      id: 'params.opensource.skip',
      name: '参数约束套件',
      status: 'skip',
      detail:
        'KVV 官方注明该套件只用于 think-mode kimi（不可变参数约束由 Kimi 平台层强制），开源部署不适用。',
      expect: '不适用',
    });
    return finish(sc, started, 'params', '参数约束', '验证不可变采样参数是否被正确约束', 'tests/params/');
  }

  for (const thinking of [false, true]) {
    const tag = thinking ? 'thinking' : 'non-thinking';
    if (ctx.signal.aborted) break;

    // 1) 不带任何可选参数应当成功
    const r0 = await paramRequest(sc, thinking, {});
    if (isInfra(r0)) {
      push(sc, {
        id: `params.${tag}.baseline`,
        name: `不带可选参数（${tag}）`,
        status: 'infra_error',
        detail: infraDetail(r0),
        expect: 'HTTP 200',
        got: r0.reached ? `HTTP ${r0.status}` : '网络失败',
        durationMs: r0.totalMs,
      });
      // 基础设施异常时后续同组用例无意义
      sc.notes.push(`${tag} 模式遇到基础设施错误，该模式后续用例已跳过。`);
      continue;
    }
    push(sc, {
      id: `params.${tag}.baseline`,
      name: `不带可选参数（${tag}）`,
      status: r0.status === 200 ? 'pass' : 'fail',
      detail: r0.status === 200 ? `成功：${truncate(r0.content, 60)}` : `HTTP ${r0.status}：${truncate(r0.text, 200)}`,
      expect: 'HTTP 200',
      got: `HTTP ${r0.status}`,
      httpStatus: r0.status,
      durationMs: r0.totalMs,
    });

    // 2) 默认值应当被接受
    for (const p of IMMUTABLE_PARAMS) {
      if (ctx.signal.aborted) break;
      const dv = thinking ? p.thinkDefault : p.nonThinkDefault;
      const r = await paramRequest(sc, thinking, { [p.name]: dv });
      const id = `params.${tag}.default.${p.name}=${dv}`;
      if (isInfra(r)) {
        push(sc, {
          id,
          name: `${p.name}=${dv} 应被接受（${tag}）`,
          status: 'infra_error',
          detail: infraDetail(r),
          expect: 'HTTP 200',
          got: r.reached ? `HTTP ${r.status}` : '网络失败',
          durationMs: r.totalMs,
        });
        continue;
      }
      push(sc, {
        id,
        name: `${p.name}=${dv} 应被接受（${tag}）`,
        status: r.status === 200 ? 'pass' : 'fail',
        detail:
          r.status === 200
            ? '默认值被接受'
            : `默认值被错误拒绝：HTTP ${r.status} ${truncate(r.text, 200)}`,
        expect: 'HTTP 200',
        got: `HTTP ${r.status}`,
        httpStatus: r.status,
        durationMs: r.totalMs,
      });
    }

    // 3) 非法值应当被拒绝（400）
    for (const p of IMMUTABLE_PARAMS) {
      if (ctx.signal.aborted) break;
      const dv = thinking ? p.thinkDefault : p.nonThinkDefault;
      if (p.wrongValue === dv) {
        push(sc, {
          id: `params.${tag}.wrong.${p.name}=${p.wrongValue}`,
          name: `${p.name}=${p.wrongValue} 应被拒绝（${tag}）`,
          status: 'skip',
          detail: '该模式下 wrong_value 与默认值相同，按 KVV 规则跳过。',
        });
        continue;
      }
      const r = await paramRequest(sc, thinking, { [p.name]: p.wrongValue });
      const id = `params.${tag}.wrong.${p.name}=${p.wrongValue}`;
      if (isInfra(r)) {
        push(sc, {
          id,
          name: `${p.name}=${p.wrongValue} 应被拒绝（${tag}）`,
          status: 'infra_error',
          detail: infraDetail(r),
          expect: 'HTTP 400',
          got: r.reached ? `HTTP ${r.status}` : '网络失败',
          durationMs: r.totalMs,
        });
        continue;
      }
      const rejected = r.status === 400;
      push(sc, {
        id,
        name: `${p.name}=${p.wrongValue} 应被拒绝（${tag}）`,
        status: rejected ? 'pass' : 'fail',
        detail: rejected
          ? `非法值被正确拒绝：${truncate(r.text, 160)}`
          : `非法值未被拒绝（HTTP ${r.status}）：参数被静默接受或忽略，会让调用方误以为设置已生效。`,
        expect: 'HTTP 400',
        got: `HTTP ${r.status}`,
        httpStatus: r.status,
        raw: truncate(r.text, 300),
        durationMs: r.totalMs,
      });
    }
  }

  // 4) 128 字符工具名应被接受且可调用
  if (!ctx.signal.aborted) {
    const name = 'tool' + 'a'.repeat(124);
    const r = await call(sc, {
      model: ctx.cfg.model,
      messages: [{ role: 'user', content: 'what is the weather in beijing?' }],
      tools: [
        {
          type: 'function',
          function: {
            name,
            description: 'Get the weather of a city.',
            parameters: {
              type: 'object',
              properties: { city: { type: 'string' } },
              required: ['city'],
            },
          },
        },
      ],
      tool_choice: 'required',
    });
    if (isInfra(r)) {
      push(sc, {
        id: 'params.tool_name_128',
        name: '128 字符工具名应可调用',
        status: 'infra_error',
        detail: infraDetail(r),
        expect: "finish_reason=tool_calls 且函数名完整",
        durationMs: r.totalMs,
      });
    } else {
      const called = r.toolCalls[0];
      const ok = r.status === 200 && r.finishReason === 'tool_calls' && called?.name === name;
      push(sc, {
        id: 'params.tool_name_128',
        name: '128 字符工具名应可调用',
        status: ok ? 'pass' : 'fail',
        detail: ok
          ? '128 字符工具名被接受且原样返回'
          : `HTTP ${r.status}，finish_reason=${r.finishReason || '(空)'}，返回的函数名=${
              called?.name ? `${called.name.slice(0, 24)}…（${called.name.length} 字符）` : '(无工具调用)'
            }`,
        expect: 'finish_reason=tool_calls 且函数名完整',
        got: `HTTP ${r.status} · finish_reason=${r.finishReason || '(空)'}`,
        httpStatus: r.status,
        durationMs: r.totalMs,
      });
    }
  }

  return finish(sc, started, 'params', '参数约束', '验证不可变采样参数是否被正确约束', 'tests/params/');
}

/* ========================== 2. 工具调用 JSON Schema ========================== */

const SCHEMA_PROMPT =
  `Call the ${KVV_TOOL_NAME} tool exactly once with minimum runtime arguments that satisfy its ` +
  'parameter schema, try your best to create the arguments. Do not copy or describe the JSON Schema ' +
  'itself. Do not include schema keywords like type, properties, required, or additionalProperties ' +
  'unless the schema explicitly requires them as argument property names. If the schema defines a ' +
  'top-level value argument, provide the minimal valid value for it. Always include every required ' +
  'property. Respect minItems, minProperties, enum, const, minimum, and minLength constraints. ' +
  'Prefer empty arrays and empty objects only when those constraints allow them. Do not answer with ' +
  'plain text.';

function pickArguments(r: RawResult, toolName: string): string | null {
  const hit = r.toolCalls.find((t) => t.name === toolName);
  return hit ? hit.arguments : null;
}

async function sendToolSchema(
  sc: SuiteCtx,
  schema: unknown,
  stream: boolean,
  maxTokens: number,
): Promise<RawResult> {
  const { params } = sc.ctx;
  const body: Record<string, unknown> = {
    model: sc.ctx.cfg.model,
    messages: [{ role: 'user', content: SCHEMA_PROMPT }],
    tools: [
      {
        type: 'function',
        function: {
          name: KVV_TOOL_NAME,
          description: 'Submit minimal JSON arguments that validate against this JSON Schema.',
          parameters: schema,
          strict: true,
        },
      },
    ],
    tool_choice: 'required',
    ...tokenField(params.tokenParam, maxTokens),
    ...thinkingExtraBody(
      params.schemaThinking,
      params.thinkMode,
      'max',
      params.enableThinkingEffort,
    ),
  };
  if (stream) body.stream = true;
  return call(sc, body);
}

async function suiteToolSchema(ctx: KvvRunContext): Promise<KvvSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'tool-schema', checks: [], notes: [] };
  const started = Date.now();
  const { params } = ctx;
  const modes: ('non-stream' | 'stream')[] = params.schemaBothModes
    ? ['non-stream', 'stream']
    : ['non-stream'];

  // 1) walle valid.jsonl 用例
  let used = 0;
  for (const c of KVV_WALLE_CASES as WalleCase[]) {
    if (ctx.signal.aborted) break;
    if (used >= params.schemaMaxCases) break;
    const { schema, reason } = classifyCase(c.schema);
    if (schema === null) continue;
    used++;
    const caseId = `${c.suite}:${c.line}`;
    for (const mode of modes) {
      if (ctx.signal.aborted) break;
      const stream = mode === 'stream';
      const r = await sendToolSchema(sc, schema, stream, params.schemaMaxTokens);
      const id = `schema.walle.${caseId}.${mode}`;
      if (isInfra(r)) {
        push(sc, {
          id,
          name: `${caseId}（${mode}）`,
          status: 'infra_error',
          detail: infraDetail(r),
          mode,
          durationMs: r.totalMs,
        });
        continue;
      }
      if (r.status !== 200) {
        push(sc, {
          id,
          name: `${caseId}（${mode}）`,
          status: 'fail',
          detail: `工具 Schema 被拒绝（HTTP ${r.status}）：${truncate(r.text, 200)}`,
          mode,
          expect: 'Schema 被接受并返回 tool_calls',
          got: `HTTP ${r.status}`,
          httpStatus: r.status,
          raw: truncate(r.text, 300),
          durationMs: r.totalMs,
        });
        continue;
      }
      const args = pickArguments(r, KVV_TOOL_NAME);
      if (args == null) {
        push(sc, {
          id,
          name: `${caseId}（${mode}）`,
          status: 'fail',
          detail: `未返回 ${KVV_TOOL_NAME} 的工具调用（finish_reason=${r.finishReason || '(空)'}，content=${truncate(r.content, 120)}）`,
          mode,
          expect: '返回该工具的 tool_calls',
          got: `finish_reason=${r.finishReason || '(空)'}`,
          httpStatus: r.status,
          durationMs: r.totalMs,
        });
        continue;
      }
      const v = validateArguments(schema, args);
      push(sc, {
        id,
        name: `${caseId}（${mode}）`,
        status: v.valid ? 'pass' : 'fail',
        detail: v.valid ? `${reason} · ${truncate(args, 120)}` : v.message,
        mode,
        expect: 'arguments 符合 schema',
        got: truncate(args, 160),
        httpStatus: r.status,
        durationMs: r.totalMs,
      });
    }
  }
  sc.notes.push(
    `已运行 walle 用例 ${used} 个（上限 ${params.schemaMaxCases}，共 ${(KVV_WALLE_CASES as WalleCase[]).length} 个可用）。`,
  );

  // 2) Go validator 补充用例：accepted 校验 canonical，rejected 必须 400
  for (const g of KVV_GO_CASES as GoCase[]) {
    if (ctx.signal.aborted) break;
    for (const mode of modes) {
      if (ctx.signal.aborted) break;
      const stream = mode === 'stream';
      const id = `schema.go.${g.id}.${mode}`;
      if (!g.accepted) {
        // 递归且无法终止的 schema：端点必须返回 400，且错误需与 schema 相关
        const body: Record<string, unknown> = {
          model: ctx.cfg.model,
          messages: [{ role: 'user', content: 'Call the tool.' }],
          tools: [
            {
              type: 'function',
              function: { name: 'walle_reject_case', parameters: g.schema, strict: true },
            },
          ],
          tool_choice: 'auto',
          ...thinkingExtraBody(params.schemaThinking, params.thinkMode, 'max', params.enableThinkingEffort),
          ...tokenField(params.tokenParam, 1),
        };
        if (stream) body.stream = true;
        const r = await call(sc, body);
        if (isInfra(r)) {
          push(sc, {
            id,
            name: `${g.id} 应被拒绝（${mode}）`,
            status: 'infra_error',
            detail: infraDetail(r),
            mode,
            durationMs: r.totalMs,
          });
          continue;
        }
        const is400 = r.status === 400;
        const related = /schema|parameters/i.test(r.text);
        push(sc, {
          id,
          name: `${g.id} 应被拒绝（${mode}）`,
          status: is400 && related ? 'pass' : 'fail',
          detail: is400
            ? related
              ? '递归 schema 被正确拒绝且错误与 schema 相关'
              : `返回 400 但错误与 schema 无关：${truncate(r.text, 160)}`
            : `未被拒绝（HTTP ${r.status}）：无法终止的递归 schema 被接受，可能在业务里把错误拖到更晚阶段。`,
          mode,
          expect: 'HTTP 400 且错误提及 schema/parameters',
          got: `HTTP ${r.status}`,
          httpStatus: r.status,
          raw: truncate(r.text, 300),
          durationMs: r.totalMs,
        });
        continue;
      }

      let schema = g.schema;
      let canonical = g.canonical;
      if (!isObjectParameterSchema(schema)) {
        schema = wrapSchemaAsParameterProperty(schema);
        canonical = wrapSchemaAsParameterProperty(canonical);
      }
      const r = await sendToolSchema(sc, schema, stream, params.schemaMaxTokens);
      if (isInfra(r)) {
        push(sc, {
          id,
          name: `${g.id}（${mode}）`,
          status: 'infra_error',
          detail: infraDetail(r),
          mode,
          durationMs: r.totalMs,
        });
        continue;
      }
      if (r.status !== 200) {
        push(sc, {
          id,
          name: `${g.id}（${mode}）`,
          status: 'fail',
          detail: `工具 Schema 被拒绝（HTTP ${r.status}）：${truncate(r.text, 200)}`,
          mode,
          expect: 'Schema 被接受',
          got: `HTTP ${r.status}`,
          httpStatus: r.status,
          raw: truncate(r.text, 300),
          durationMs: r.totalMs,
        });
        continue;
      }
      const args = pickArguments(r, KVV_TOOL_NAME);
      const v = validateArguments(canonical, args);
      push(sc, {
        id,
        name: `${g.id}（${mode}）`,
        status: v.valid ? 'pass' : 'fail',
        detail: v.valid ? `符合 Canonical 形式 · ${truncate(args ?? '', 120)}` : v.message,
        mode,
        expect: 'arguments 符合 Canonical schema',
        got: truncate(args ?? '(无)', 160),
        httpStatus: r.status,
        durationMs: r.totalMs,
      });
    }
  }

  // 3) pattern 不得截断到首字符
  for (const mode of modes) {
    if (ctx.signal.aborted) break;
    const stream = mode === 'stream';
    const r = await call(sc, {
      model: ctx.cfg.model,
      messages: [
        {
          role: 'user',
          content:
            '请调用 semantic_search_metrics 工具查询指标：keyword 传「消耗」，model_name 传「客户视角全流量转化表」。两个参数都必须传完整字符串，不要只传首字。',
        },
      ],
      tools: [
        {
          type: 'function',
          function: {
            name: 'semantic_search_metrics',
            description: '按关键字在指定语义模型内搜索指标定义。',
            parameters: {
              type: 'object',
              properties: {
                keyword: {
                  type: 'string',
                  minLength: 1,
                  pattern: '\\S',
                  description: '检索关键字，例如：消耗',
                },
                model_name: { type: 'string', description: '语义模型中文名，无 pattern 对照字段' },
              },
              required: ['keyword', 'model_name'],
            },
          },
        },
      ],
      ...tokenField(params.tokenParam, 1024),
      ...(stream ? { stream: true } : {}),
    });
    const id = `schema.pattern_no_truncation.${mode}`;
    if (isInfra(r)) {
      push(sc, {
        id,
        name: `pattern 不得截断到首字符（${mode}）`,
        status: 'infra_error',
        detail: infraDetail(r),
        mode,
        durationMs: r.totalMs,
      });
      continue;
    }
    const args = pickArguments(r, 'semantic_search_metrics');
    let ok = false;
    let parsed: any = null;
    try {
      parsed = args ? JSON.parse(args) : null;
      ok = parsed?.keyword === '消耗' && parsed?.model_name === '客户视角全流量转化表';
    } catch {
      ok = false;
    }
    push(sc, {
      id,
      name: `pattern 不得截断到首字符（${mode}）`,
      status: ok ? 'pass' : 'fail',
      detail: ok
        ? '未锚定的 pattern \\S 未被当成 ^\\S$'
        : `参数被截断或改写：${truncate(args ?? '(无工具调用)', 200)}`,
      mode,
      expect: 'keyword=消耗 且 model_name=客户视角全流量转化表',
      got: truncate(args ?? '(无工具调用)', 200),
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  return finish(
    sc,
    started,
    'tool-schema',
    '工具调用 JSON Schema',
    '验证端点能否接受合法 MFJS Schema，并返回符合该 Schema 的 arguments',
    'tests/tool_call_json_schema/',
  );
}

/* ========================== 3. 工具调用拒绝用例 ========================== */

async function suiteToolcallReject(ctx: KvvRunContext): Promise<KvvSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'toolcall-reject', checks: [], notes: [] };
  const started = Date.now();
  const { params } = ctx;

  for (const c of KVV_REJECT_CASES) {
    if (ctx.signal.aborted) break;
    const body: Record<string, unknown> = {
      model: ctx.cfg.model,
      messages: c.messages,
      tools: c.tools,
      tool_choice: 'auto',
    };
    if (c.thinking && params.thinkMode === 'kimi') {
      body.thinking = c.thinking;
    }
    const r = await call(sc, body);
    const id = `reject.${c.id}`;
    if (isInfra(r)) {
      push(sc, {
        id,
        name: '畸形 tool_calls 应被拒绝',
        status: 'infra_error',
        detail: infraDetail(r),
        expect: 'HTTP 400',
        durationMs: r.totalMs,
      });
      continue;
    }
    const ok = r.status === 400;
    push(sc, {
      id,
      name: '畸形 tool_calls 应被拒绝',
      status: ok ? 'pass' : 'fail',
      detail: ok
        ? `缺少 function.name 的工具调用被正确拒绝：${truncate(r.text, 160)}`
        : `未被拒绝（HTTP ${r.status}）：畸形工具调用被接受，Agent 链路里的错误会延后爆发。`,
      expect: 'HTTP 400',
      got: `HTTP ${r.status}`,
      httpStatus: r.status,
      raw: truncate(r.text, 300),
      durationMs: r.totalMs,
    });
  }

  sc.notes.push(
    '原始用例来自生产 badcase（单条 1224～9431 条消息、3.2MB），此处内置的是保留畸形结构的精简复现版：assistant 消息的 tool_calls 中 function 缺少 name 字段。',
  );

  return finish(
    sc,
    started,
    'toolcall-reject',
    '工具调用拒绝用例',
    '验证畸形工具调用请求（缺少 function.name）是否被一致拒绝',
    'tests/toolcall_reject_cases/',
  );
}

/* ============================ 4. K3 特性契约 ============================ */

const WEATHER_TOOL = {
  type: 'function',
  function: {
    name: 'get_weather',
    description: 'Get the weather of a city.',
    parameters: {
      type: 'object',
      properties: { city: { type: 'string' } },
      required: ['city'],
    },
  },
};

function fnTool(name: string, description = 'A tool.') {
  return {
    type: 'function',
    function: { name, description, parameters: { type: 'object', properties: {} } },
  };
}

function nestedTool() {
  return {
    type: 'function',
    function: {
      name: 'nested_tool',
      description: 'A tool with a nested parameter schema.',
      parameters: {
        type: 'object',
        properties: {
          location: {
            type: 'object',
            properties: { lat: { type: 'number' }, lon: { type: 'number' } },
          },
        },
      },
    },
  };
}

function toolWithout(field: string) {
  const tool: any = {
    type: 'function',
    function: { name: 'good_tool', description: 'A tool.', parameters: { type: 'object', properties: {} } },
  };
  if (field === 'name' || field === 'parameters') delete tool.function[field];
  else delete tool[field];
  return tool;
}

const EFFORT_MESSAGES = [
  { role: 'user', content: '鸡兔同笼，共有 35 个头，94 条腿。问鸡和兔各有多少只？请逐步推理。' },
];

/** 期望 200 且返回工具调用 */
async function expectToolCall(
  sc: SuiteCtx,
  id: string,
  name: string,
  body: Record<string, unknown>,
  expectNames: string[],
): Promise<void> {
  const r = await call(sc, body);
  if (isInfra(r)) {
    push(sc, { id, name, status: 'infra_error', detail: infraDetail(r), durationMs: r.totalMs });
    return;
  }
  if (r.status !== 200) {
    push(sc, {
      id,
      name,
      status: 'fail',
      detail: `HTTP ${r.status}：${truncate(r.text, 200)}`,
      expect: 'HTTP 200 且 finish_reason=tool_calls',
      got: `HTTP ${r.status}`,
      httpStatus: r.status,
      raw: truncate(r.text, 300),
      durationMs: r.totalMs,
    });
    return;
  }
  const called = r.toolCalls.map((t) => t.name);
  const ok = r.finishReason === 'tool_calls' && called.some((n) => expectNames.includes(n));
  push(sc, {
    id,
    name,
    status: ok ? 'pass' : 'fail',
    detail: ok
      ? `调用了 ${called.join('、')}`
      : `未按要求发起工具调用（finish_reason=${r.finishReason || '(空)'}，已调用=${
          called.join('、') || '(无)'
        }）。要求调用却以 stop 结束，属于特性契约差异，不能记成「模型选择不调用」。`,
    expect: `finish_reason=tool_calls 且调用 ${expectNames.join('/')}`,
    got: `finish_reason=${r.finishReason || '(空)'} · 已调用 ${called.join('、') || '(无)'}`,
    httpStatus: r.status,
    durationMs: r.totalMs,
  });
}

/** 期望被拒绝（400） */
async function expectRejected(
  sc: SuiteCtx,
  id: string,
  name: string,
  body: Record<string, unknown>,
): Promise<void> {
  const r = await call(sc, body);
  if (isInfra(r)) {
    push(sc, { id, name, status: 'infra_error', detail: infraDetail(r), durationMs: r.totalMs });
    return;
  }
  const ok = r.status === 400;
  push(sc, {
    id,
    name,
    status: ok ? 'pass' : 'fail',
    detail: ok
      ? `被正确拒绝：${truncate(r.text, 160)}`
      : `未被拒绝（HTTP ${r.status}）：非法输入被接受，会让调用方拿到无法解析的结构化结果。`,
    expect: 'HTTP 400',
    got: `HTTP ${r.status}`,
    httpStatus: r.status,
    raw: truncate(r.text, 300),
    durationMs: r.totalMs,
  });
}

async function suiteK3Features(ctx: KvvRunContext): Promise<KvvSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'k3-features', checks: [], notes: [] };
  const started = Date.now();
  const { params } = ctx;
  const model = ctx.cfg.model;
  const platformOnly = params.thinkMode === 'kimi';

  /* ---- 4.1 dynamic tools（messages[].tools） ---- */
  await expectToolCall(
    sc,
    'feat.dynamic.system_callable',
    'system 消息内声明的动态工具可被调用',
    {
      model,
      messages: [
        { role: 'system', content: '', tools: [WEATHER_TOOL] },
        { role: 'user', content: 'what is the weather in beijing?' },
      ],
      tool_choice: 'required',
    },
    ['get_weather'],
  );

  await expectToolCall(
    sc,
    'feat.dynamic.subsequent_system',
    '非首条 system 消息中的动态工具可被调用',
    {
      model,
      messages: [
        { role: 'system', content: 'You are a helpful assistant.' },
        { role: 'user', content: 'hi' },
        { role: 'assistant', content: 'Hello!' },
        { role: 'system', content: '', tools: [WEATHER_TOOL] },
        { role: 'user', content: 'what is the weather in beijing?' },
      ],
      tool_choice: 'required',
    },
    ['get_weather'],
  );

  await expectToolCall(
    sc,
    'feat.dynamic.as_last_message',
    '动态工具作为最后一条消息时可被调用',
    {
      model,
      messages: [
        { role: 'user', content: 'what is the weather in beijing?' },
        { role: 'system', content: '', tools: [WEATHER_TOOL] },
      ],
      tool_choice: 'required',
    },
    ['get_weather'],
  );

  await expectToolCall(
    sc,
    'feat.dynamic.three_tools',
    '单条消息内 3 个动态工具',
    {
      model,
      messages: [
        { role: 'system', content: '', tools: [fnTool('get_weather'), fnTool('get_time'), fnTool('get_news')] },
        { role: 'user', content: 'what is the weather in beijing?' },
      ],
      tool_choice: 'required',
    },
    ['get_weather', 'get_time', 'get_news'],
  );

  await expectToolCall(
    sc,
    'feat.dynamic.nested_schema',
    '带嵌套参数 Schema 的动态工具',
    {
      model,
      messages: [
        { role: 'system', content: '', tools: [nestedTool()] },
        { role: 'user', content: 'use the tool' },
      ],
      tool_choice: 'required',
    },
    ['nested_tool'],
  );

  await expectToolCall(
    sc,
    'feat.dynamic.two_messages',
    '两条 system 消息各声明不同工具',
    {
      model,
      messages: [
        { role: 'system', content: '', tools: [fnTool('get_weather')] },
        { role: 'system', content: '', tools: [fnTool('get_time')] },
        { role: 'user', content: 'what is the weather in beijing?' },
      ],
      tool_choice: 'required',
    },
    ['get_weather', 'get_time'],
  );

  await expectToolCall(
    sc,
    'feat.dynamic.strict_false',
    'strict=false 的动态工具被接受',
    {
      model,
      messages: [
        {
          role: 'system',
          content: '',
          tools: [
            {
              type: 'function',
              function: {
                name: 'get_weather',
                description: 'Get the weather of a city.',
                strict: false,
                parameters: { type: 'object', properties: { city: { type: 'string' } } },
              },
            },
          ],
        },
        { role: 'user', content: 'what is the weather in beijing?' },
      ],
      tool_choice: 'required',
    },
    ['get_weather'],
  );

  await expectToolCall(
    sc,
    'feat.dynamic.global_and_dynamic',
    '全局工具与动态工具共存时动态工具可被调用',
    {
      model,
      tools: [fnTool('get_stock_price', 'Get the stock price of a company.')],
      messages: [
        { role: 'system', content: '', tools: [WEATHER_TOOL] },
        { role: 'user', content: 'what is the weather in beijing?' },
      ],
      tool_choice: 'required',
    },
    ['get_weather'],
  );

  await expectToolCall(
    sc,
    'feat.dynamic.name_128',
    '128 字符动态工具名可被调用',
    {
      model,
      messages: [
        {
          role: 'system',
          content: '',
          tools: [
            {
              type: 'function',
              function: {
                name: 'tool' + 'a'.repeat(124),
                description: 'Get the weather of a city.',
                parameters: {
                  type: 'object',
                  properties: { city: { type: 'string' } },
                  required: ['city'],
                },
              },
            },
          ],
        },
        { role: 'user', content: 'what is the weather in beijing?' },
      ],
      tool_choice: 'required',
    },
    ['tool' + 'a'.repeat(124)],
  );

  /* ---- 4.2 负例：非法声明应被拒绝（仅 Kimi 平台层） ---- */
  if (params.featuresNegative) {
    if (!platformOnly) {
      push(sc, {
        id: 'feat.negative.skip',
        name: '非法声明拒绝类用例',
        status: 'skip',
        detail:
          '这些 400 由 Kimi 平台的 walle/MFJS 层产生，开源部署（vLLM 等）有意不实现，KVV 官方同样跳过。',
        expect: '不适用',
      });
    } else {
      await expectRejected(sc, 'feat.neg.user_msg_tools', 'user 消息内的动态工具应被拒绝', {
        model,
        messages: [
          { role: 'user', content: 'hi', tools: [WEATHER_TOOL] },
          { role: 'user', content: 'what is the weather in beijing?' },
        ],
      });
      await expectRejected(sc, 'feat.neg.assistant_msg_tools', 'assistant 消息内的动态工具应被拒绝', {
        model,
        messages: [
          { role: 'user', content: 'hi' },
          { role: 'assistant', content: 'hello', tools: [WEATHER_TOOL] },
          { role: 'user', content: 'what is the weather in beijing?' },
        ],
      });
      await expectRejected(sc, 'feat.neg.content_and_tools', 'system 同时带非空 content 与动态工具应被拒绝', {
        model,
        messages: [
          { role: 'system', content: 'not empty', tools: [WEATHER_TOOL] },
          { role: 'user', content: 'hello' },
        ],
      });
      for (const missing of ['type', 'function', 'name']) {
        await expectRejected(sc, `feat.neg.missing_${missing}`, `动态工具缺少 ${missing} 应被拒绝`, {
          model,
          messages: [
            { role: 'system', content: '', tools: [toolWithout(missing)] },
            { role: 'user', content: 'hello' },
          ],
        });
      }
      const badNames: [string, string][] = [
        ['starts_with_number', '1bad_name'],
        ['special_char', 'bad@name'],
        ['empty', ''],
        ['too_long_257', 'a'.repeat(257)],
      ];
      for (const [label, nm] of badNames) {
        await expectRejected(sc, `feat.neg.name_${label}`, `非法工具名（${label}）应被拒绝`, {
          model,
          messages: [
            { role: 'system', content: '', tools: [fnTool(nm)] },
            { role: 'user', content: 'hello' },
          ],
        });
      }
      await expectRejected(sc, 'feat.neg.bogus_type', '不支持的 tool type 应被拒绝', {
        model,
        messages: [
          { role: 'system', content: '', tools: [{ type: 'bogus', function: { name: 'x' } }] },
          { role: 'user', content: 'hello' },
        ],
      });
      await expectRejected(sc, 'feat.neg.mixed_bogus', '合法与非法 type 混用应被拒绝', {
        model,
        messages: [
          {
            role: 'system',
            content: '',
            tools: [fnTool('good_tool'), { type: 'bogus', function: { name: 'x' } }],
          },
          { role: 'user', content: 'hello' },
        ],
      });
      await expectRejected(sc, 'feat.neg.tools_not_array', 'tools 不是数组应被拒绝', {
        model,
        messages: [
          { role: 'system', content: '', tools: { type: 'function' } },
          { role: 'user', content: 'hello' },
        ],
      });
      await expectRejected(sc, 'feat.neg.tools_item_not_object', 'tools 元素不是对象应被拒绝', {
        model,
        messages: [
          { role: 'system', content: '', tools: [null] },
          { role: 'user', content: 'hello' },
        ],
      });
      await expectRejected(sc, 'feat.neg.dup_in_message', '同消息内重复工具名应被拒绝', {
        model,
        messages: [
          { role: 'system', content: '', tools: [fnTool('dup'), fnTool('dup')] },
          { role: 'user', content: 'hello' },
        ],
      });
      await expectRejected(sc, 'feat.neg.dup_across_messages', '跨消息重复工具名应被拒绝', {
        model,
        messages: [
          { role: 'system', content: '', tools: [fnTool('dup')] },
          { role: 'system', content: '', tools: [fnTool('dup')] },
          { role: 'user', content: 'hello' },
        ],
      });
      await expectRejected(sc, 'feat.neg.dup_global_dynamic', '全局与动态工具重名应被拒绝', {
        model,
        tools: [fnTool('dup')],
        messages: [
          { role: 'system', content: '', tools: [fnTool('dup')] },
          { role: 'user', content: 'hello' },
        ],
      });
      await expectRejected(sc, 'feat.neg.tool_role_no_id', 'tool 消息缺少 tool_call_id 应被拒绝', {
        model,
        messages: [
          { role: 'tool', content: 'some tool result' },
          { role: 'user', content: 'hello' },
        ],
      });
    }
  }

  /* ---- 4.3 response_format ---- */
  {
    const r = await call(sc, {
      model,
      messages: [{ role: 'user', content: '用一句话介绍北京。' }],
      response_format: { type: 'text' },
    });
    const ok = r.status === 200 && r.finishReason === 'stop' && !!r.content;
    push(sc, {
      id: 'feat.rf.text',
      name: 'response_format=text 返回纯文本',
      status: isInfra(r) ? 'infra_error' : ok ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : ok
          ? `返回文本：${truncate(r.content, 60)}`
          : `HTTP ${r.status}，finish_reason=${r.finishReason || '(空)'}，content=${truncate(r.content, 60)}`,
      expect: 'finish_reason=stop 且有文本',
      got: `HTTP ${r.status} · finish_reason=${r.finishReason || '(空)'}`,
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  {
    const r = await call(sc, {
      model,
      messages: [
        {
          role: 'user',
          content: "Return the weather of Beijing as JSON. The response must contain a key named 'city'.",
        },
      ],
      response_format: { type: 'json_object' },
    });
    let ok = false;
    let parsed: any = null;
    try {
      parsed = JSON.parse(r.content);
      ok = r.status === 200 && !!parsed && typeof parsed === 'object' && 'city' in parsed;
    } catch {
      ok = false;
    }
    push(sc, {
      id: 'feat.rf.json_object',
      name: 'response_format=json_object 返回合法 JSON 对象',
      status: isInfra(r) ? 'infra_error' : ok ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : ok
          ? `合法 JSON 且含 city 键：${truncate(r.content, 120)}`
          : `未返回含 city 键的 JSON 对象：${truncate(r.content || r.text, 200)}`,
      expect: '合法 JSON 对象且含 city 键',
      got: truncate(r.content || `HTTP ${r.status}`, 160),
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  for (const strict of [true, false]) {
    const r = await call(sc, {
      model,
      messages: [
        {
          role: 'user',
          content: strict
            ? 'Return the weather of Beijing as JSON following the schema.'
            : 'Return the weather of Beijing as JSON.',
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'weather',
          strict,
          schema: strict
            ? {
                type: 'object',
                properties: { city: { type: 'string' }, temperature: { type: 'number' } },
                required: ['city', 'temperature'],
                additionalProperties: false,
              }
            : { type: 'object', properties: { city: { type: 'string' } } },
        },
      },
    });
    let ok = false;
    let parsed: any = null;
    try {
      parsed = JSON.parse(r.content);
      if (strict) {
        ok =
          r.status === 200 &&
          typeof parsed?.city === 'string' &&
          typeof parsed?.temperature === 'number';
      } else {
        ok = r.status === 200 && !!parsed && typeof parsed === 'object' && !Array.isArray(parsed);
      }
    } catch {
      ok = false;
    }
    push(sc, {
      id: `feat.rf.json_schema_strict_${strict}`,
      name: `response_format=json_schema（strict=${strict}）`,
      status: isInfra(r) ? 'infra_error' : ok ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : ok
          ? strict
            ? `输出符合 schema：${truncate(r.content, 120)}`
            : `返回合法 JSON 对象：${truncate(r.content, 120)}`
          : `输出不符合预期：${truncate(r.content || r.text, 200)}`,
      expect: strict ? 'city 为字符串且 temperature 为数字' : '合法 JSON 对象',
      got: truncate(r.content || `HTTP ${r.status}`, 160),
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  if (params.featuresNegative && platformOnly) {
    await expectRejected(sc, 'feat.rf.invalid_type', '非法 response_format.type 应被拒绝', {
      model,
      messages: [{ role: 'user', content: 'hello' }],
      response_format: { type: 'bogus' },
    });
    await expectRejected(sc, 'feat.rf.missing_name', 'json_schema 缺少 name 应被拒绝', {
      model,
      messages: [{ role: 'user', content: 'hello' }],
      response_format: { type: 'json_schema', json_schema: { schema: { type: 'object' } } },
    });
    await expectRejected(sc, 'feat.rf.missing_schema', 'json_schema 缺少 schema 应被拒绝', {
      model,
      messages: [{ role: 'user', content: 'hello' }],
      response_format: { type: 'json_schema', json_schema: { name: 'weather' } },
    });
    await expectRejected(sc, 'feat.rf.missing_json_schema', 'type=json_schema 但无 json_schema 字段应被拒绝', {
      model,
      messages: [{ role: 'user', content: 'hello' }],
      response_format: { type: 'json_schema' },
    });
    await expectRejected(sc, 'feat.rf.strict_non_boolean', 'json_schema.strict 非布尔值应被拒绝', {
      model,
      messages: [{ role: 'user', content: 'hello' }],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'weather', strict: 'yes', schema: { type: 'object' } },
      },
    });
    await expectRejected(sc, 'feat.rf.schema_not_object', 'json_schema.schema 非对象应被拒绝', {
      model,
      messages: [{ role: 'user', content: 'hello' }],
      response_format: { type: 'json_schema', json_schema: { name: 'weather', schema: 'x' } },
    });
  }

  /* ---- 4.4 tool_choice ---- */
  {
    const r = await call(sc, {
      model,
      messages: [{ role: 'user', content: '请简要回答：北京天气怎么样？' }],
      tools: [WEATHER_TOOL],
      tool_choice: 'required',
    });
    const ok = r.status === 200 && r.finishReason === 'tool_calls' && r.toolCalls.length > 0;
    push(sc, {
      id: 'feat.tc.required_forces',
      name: "tool_choice=required 强制发起调用",
      status: isInfra(r) ? 'infra_error' : ok ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : ok
          ? `调用了 ${r.toolCalls.map((t) => t.name).join('、')}`
          : `未强制调用（finish_reason=${r.finishReason || '(空)'}）`,
      expect: 'finish_reason=tool_calls',
      got: `HTTP ${r.status} · finish_reason=${r.finishReason || '(空)'}`,
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  {
    const r = await call(sc, {
      model,
      messages: [{ role: 'user', content: '请查一下北京的天气。' }],
      tools: [WEATHER_TOOL],
      tool_choice: 'none',
    });
    const ok = r.status === 200 && r.toolCalls.length === 0 && r.finishReason === 'stop';
    push(sc, {
      id: 'feat.tc.none_forbids',
      name: "tool_choice=none 禁止调用",
      status: isInfra(r) ? 'infra_error' : ok ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : ok
          ? '未产生工具调用'
          : `仍产生了工具调用：${r.toolCalls.map((t) => t.name).join('、')}`,
      expect: '无 tool_calls 且 finish_reason=stop',
      got: `HTTP ${r.status} · finish_reason=${r.finishReason || '(空)'} · 调用 ${r.toolCalls.length} 个`,
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  for (const tc of ['none', 'auto'] as const) {
    const r = await call(sc, {
      model,
      messages: [{ role: 'user', content: '你好。' }],
      tool_choice: tc,
    });
    const ok = r.status === 200 && r.toolCalls.length === 0 && !!r.content;
    push(sc, {
      id: `feat.tc.${tc}_without_tools`,
      name: `tool_choice=${tc} 且无 tools 字段应成功`,
      status: isInfra(r) ? 'infra_error' : ok ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : ok
          ? `返回文本：${truncate(r.content, 60)}`
          : `HTTP ${r.status}，工具调用 ${r.toolCalls.length} 个：${truncate(r.text, 160)}`,
      expect: 'HTTP 200 且无 tool_calls',
      got: `HTTP ${r.status} · 调用 ${r.toolCalls.length} 个`,
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  {
    const r = await call(sc, {
      model,
      messages: [{ role: 'user', content: '北京天气怎么样？' }],
      tool_choice: 'required',
    });
    push(sc, {
      id: 'feat.tc.required_without_tools',
      name: 'tool_choice=required 但无 tools 应被拒绝',
      status: isInfra(r) ? 'infra_error' : r.status === 400 ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : r.status === 400
          ? `被正确拒绝：${truncate(r.text, 160)}`
          : `未被拒绝（HTTP ${r.status}）`,
      expect: 'HTTP 400',
      got: `HTTP ${r.status}`,
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  if (params.featuresNegative && platformOnly) {
    await expectRejected(sc, 'feat.tc.empty_tools_required', 'tools 为空数组且 required 应被拒绝', {
      model,
      messages: [{ role: 'user', content: 'what is the weather in beijing?' }],
      tools: [],
      tool_choice: 'required',
    });
    await expectRejected(sc, 'feat.tc.invalid_value', '非法 tool_choice 值应被拒绝', {
      model,
      messages: [{ role: 'user', content: '北京天气怎么样？' }],
      tools: [WEATHER_TOOL],
      tool_choice: 'bogus',
    });
  }

  /* ---- 4.5 stop 序列不应作用于 reasoning ---- */
  {
    const r = await call(sc, {
      model,
      messages: [{ role: 'user', content: 'Reply with exactly <block>no</block>.' }],
      stop: ['</block>'],
      ...tokenField(params.tokenParam, 256),
    });
    const ok = r.status === 200 && r.content === '<block>no' && r.finishReason === 'stop';
    push(sc, {
      id: 'feat.stop.matches_content',
      name: 'stop 序列只截断正文、不截断思考内容',
      status: isInfra(r) ? 'infra_error' : ok ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : ok
          ? '正文在 </block> 处截断，思考内容未受影响'
          : `正文=${JSON.stringify(truncate(r.content, 80))}，finish_reason=${r.finishReason || '(空)'}。若 stop 序列出现在 reasoning 里也不该截断正文。`,
      expect: 'content === "<block>no" 且 finish_reason=stop',
      got: `content=${JSON.stringify(truncate(r.content, 80))} · finish_reason=${r.finishReason || '(空)'}`,
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  /* ---- 4.6 thinking effort ---- */
  {
    const r = await call(sc, {
      model,
      messages: EFFORT_MESSAGES,
      ...tokenField(params.tokenParam, 32 * 1024),
      ...thinkingExtraBody(true, params.thinkMode, null, params.enableThinkingEffort),
    });
    const ok = r.status === 200 && !!r.content && !!r.reasoning;
    push(sc, {
      id: 'feat.effort.enabled_returns_reasoning',
      name: '开启思考时返回 reasoning_content 与正文',
      status: isInfra(r) ? 'infra_error' : ok ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : ok
          ? `思考 ${r.reasoning.length} 字符，正文 ${r.content.length} 字符`
          : `reasoning=${r.reasoning.length} 字符，content=${r.content.length} 字符。只看到最终正文不足以证明推理被保留。`,
      expect: '同时返回 reasoning_content 与 content',
      got: `reasoning ${r.reasoning.length} · content ${r.content.length}`,
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  {
    // 省略 thinking.type 时默认为 enabled（opensource 模式整体省略该参数）
    const r = await call(sc, {
      model,
      messages: EFFORT_MESSAGES,
      ...tokenField(params.tokenParam, 32 * 1024),
      ...(params.thinkMode === 'opensource' ? {} : { thinking: { keep: 'all' } }),
    });
    const ok = r.status === 200 && !!r.reasoning && !!r.content;
    push(sc, {
      id: 'feat.effort.default_enabled',
      name: '省略 thinking.type 时默认开启思考',
      status: isInfra(r) ? 'infra_error' : ok ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : ok
          ? `默认返回思考内容（${r.reasoning.length} 字符）`
          : `未返回 reasoning_content（HTTP ${r.status}）`,
      expect: '返回 reasoning_content',
      got: `reasoning ${r.reasoning.length} 字符`,
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  {
    // 直接询问当前生效的 effort
    const r = await call(sc, {
      model,
      messages: [
        { role: 'user', content: 'Which thinking_effort is the system invoked with? (low/high/max)' },
      ],
      ...tokenField(params.tokenParam, 256),
      ...thinkingExtraBody(true, params.thinkMode, null, params.enableThinkingEffort),
    });
    const ok = r.status === 200 && /max/i.test(r.content);
    push(sc, {
      id: 'feat.effort.default_is_max',
      name: '省略 effort 时默认按 max 生效',
      status: isInfra(r) ? 'infra_error' : ok ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : ok
          ? `模型自报 effort 含 max：${truncate(r.content, 80)}`
          : `模型自报 effort 未含 max：${truncate(r.content, 160)}`,
      expect: '自报 effort 含 max',
      got: truncate(r.content || `HTTP ${r.status}`, 160),
      httpStatus: r.status,
      durationMs: r.totalMs,
    });
  }

  {
    // 流式必须返回 reasoning 分片
    const r = await call(sc, {
      model,
      messages: EFFORT_MESSAGES,
      ...tokenField(params.tokenParam, 32 * 1024),
      stream: true,
      ...thinkingExtraBody(true, params.thinkMode, 'high', params.enableThinkingEffort),
    });
    const ok = r.status === 200 && !!r.reasoning && !!r.content && r.finishReason === 'stop';
    push(sc, {
      id: 'feat.effort.stream_reasoning_chunks',
      name: '流式响应包含 reasoning 分片',
      status: isInfra(r) ? 'infra_error' : ok ? 'pass' : 'fail',
      detail: isInfra(r)
        ? infraDetail(r)
        : ok
          ? `重组出思考 ${r.reasoning.length} 字符、正文 ${r.content.length} 字符（${r.chunkCount} 个分片）`
          : `reasoning=${r.reasoning.length}，content=${r.content.length}，finish_reason=${r.finishReason || '(空)'}，分片 ${r.chunkCount} 个`,
      expect: '同时有 reasoning 与 content 分片，且 finish_reason=stop',
      got: `reasoning ${r.reasoning.length} · content ${r.content.length} · finish_reason=${r.finishReason || '(空)'}`,
      httpStatus: r.status,
      mode: 'stream',
      durationMs: r.totalMs,
    });
  }

  {
    // reasoning_effort 在没有 thinking.effort 时生效
    const ask = async (effort: Effort) =>
      call(sc, {
        model,
        messages: EFFORT_MESSAGES,
        ...tokenField(params.tokenParam, 32 * 1024),
        ...thinkingExtraBody(true, params.thinkMode, null, params.enableThinkingEffort),
        reasoning_effort: effort,
      });
    const low = await ask('low');
    const high = await ask('max');
    if (isInfra(low) || isInfra(high)) {
      push(sc, {
        id: 'feat.effort.reasoning_effort_effective',
        name: '无 thinking.effort 时 reasoning_effort 生效',
        status: 'infra_error',
        detail: isInfra(low) ? infraDetail(low) : infraDetail(high),
        durationMs: low.totalMs + high.totalMs,
      });
    } else {
      const ok = low.status === 200 && high.status === 200 && high.reasoning.length > low.reasoning.length;
      push(sc, {
        id: 'feat.effort.reasoning_effort_effective',
        name: '无 thinking.effort 时 reasoning_effort 生效',
        status: ok ? 'pass' : 'fail',
        detail: ok
          ? `max 的思考长度（${high.reasoning.length}）大于 low（${low.reasoning.length}）`
          : `low=${low.reasoning.length}，max=${high.reasoning.length}（HTTP ${low.status}/${high.status}）。推理长度本身有噪声，可重跑确认。`,
        expect: 'max 的 reasoning 长度 > low',
        got: `low ${low.reasoning.length} · max ${high.reasoning.length}`,
        durationMs: low.totalMs + high.totalMs,
      });
    }
  }

  return finish(
    sc,
    started,
    'k3-features',
    'K3 特性契约',
    '验证动态工具、response_format、tool_choice、stop 与思考 effort 等特性契约',
    'tests/k3_features/',
  );
}

/* ========================== 5. prompt token 计数 ========================== */

const STANDARD_PARAMS = new Set([
  'messages',
  'max_tokens',
  'max_completion_tokens',
  'temperature',
  'top_p',
  'n',
  'stop',
  'presence_penalty',
  'frequency_penalty',
  'logit_bias',
  'logprobs',
  'top_logprobs',
  'seed',
  'tools',
  'tool_choice',
  'parallel_tool_calls',
  'response_format',
  'reasoning_effort',
  'user',
  'stream_options',
]);

const MAX_PROMPT_TOKEN_OVERCOUNT = 3;

interface PromptTokenCase {
  id: string;
  description: string;
  request: Record<string, any>;
  expected: number;
  vision: boolean;
}

async function suitePromptTokens(ctx: KvvRunContext): Promise<KvvSuiteResult> {
  const sc: SuiteCtx = { ctx, suiteId: 'prompt-tokens', checks: [], notes: [] };
  const started = Date.now();
  const { params } = ctx;
  const cases = (KVV_PROMPT_TOKEN_CASES as PromptTokenCase[]).filter(
    (c) => params.tokenIncludeVision || !c.vision,
  );
  const limit = Math.max(1, params.tokenMaxCases);
  let ran = 0;
  let skippedVision = 0;

  for (const c of cases) {
    if (ctx.signal.aborted) break;
    if (ran >= limit) break;

    // 视觉用例需要把夹具图片按用例尺寸缩放后转成 base64
    let request: Record<string, any>;
    try {
      request = c.vision ? await materializeVision(c.request) : structuredClone(c.request);
    } catch (e) {
      push(sc, {
        id: `tokens.${c.id}`,
        name: c.id,
        status: 'blocked',
        detail: `无法准备视觉夹具：${(e as Error).message}`,
        expect: `prompt_tokens ∈ [${c.expected}, ${c.expected + MAX_PROMPT_TOKEN_OVERCOUNT}]`,
      });
      skippedVision++;
      continue;
    }

    // 与 KVV 一致：重命名 token 参数、强制流式并要求 usage
    if (params.tokenParam === 'max_completion_tokens' && 'max_tokens' in request) {
      request.max_completion_tokens = request.max_tokens;
      delete request.max_tokens;
    }
    request.model = ctx.cfg.model;
    request.stream = true;
    request.stream_options = { ...(request.stream_options ?? {}), include_usage: true };
    void STANDARD_PARAMS;

    const r = await call(sc, request);
    ran++;
    const id = `tokens.${c.id}`;
    // opensource（vLLM）会多算生成前缀的 3 个 channel 标记 token
    const expected =
      params.thinkMode === 'opensource' ? c.expected + 3 : c.expected;
    const lo = expected;
    const hi = expected + MAX_PROMPT_TOKEN_OVERCOUNT;

    if (isInfra(r)) {
      push(sc, {
        id,
        name: c.id,
        status: 'infra_error',
        detail: infraDetail(r),
        expect: `prompt_tokens ∈ [${lo}, ${hi}]`,
        durationMs: r.totalMs,
      });
      continue;
    }
    if (r.status !== 200) {
      push(sc, {
        id,
        name: c.id,
        status: 'fail',
        detail: `HTTP ${r.status}：${truncate(r.text, 200)}`,
        expect: `prompt_tokens ∈ [${lo}, ${hi}]`,
        got: `HTTP ${r.status}`,
        httpStatus: r.status,
        raw: truncate(r.text, 300),
        durationMs: r.totalMs,
      });
      continue;
    }
    if (r.promptTokens == null) {
      push(sc, {
        id,
        name: c.id,
        status: 'fail',
        detail:
          '流式响应未带 usage.prompt_tokens。缺少该字段时成本核算、配额控制与限流预估都失去可靠依据。',
        expect: `prompt_tokens ∈ [${lo}, ${hi}]`,
        got: '无 usage',
        httpStatus: r.status,
        mode: 'stream',
        durationMs: r.totalMs,
      });
      continue;
    }
    const ok = r.promptTokens >= lo && r.promptTokens <= hi;
    push(sc, {
      id,
      name: c.id,
      status: ok ? 'pass' : 'fail',
      detail: ok
        ? `prompt_tokens=${r.promptTokens}（期望 ${lo}～${hi}）· ${c.description}`
        : `prompt_tokens=${r.promptTokens}，超出可接受区间 [${lo}, ${hi}]（偏差 ${r.promptTokens - expected >= 0 ? '+' : ''}${
            r.promptTokens - expected
          }）。上报值无法与参考分词器对应。`,
      expect: `prompt_tokens ∈ [${lo}, ${hi}]`,
      got: `prompt_tokens=${r.promptTokens}`,
      httpStatus: r.status,
      mode: 'stream',
      durationMs: r.totalMs,
    });
  }

  sc.notes.push(
    `已运行 ${ran} 个用例（上限 ${limit}）。期望值来自 Kimi 参考分词器（tokenism），仅对 Kimi 系列模型有可比性；非 Kimi 模型出现偏差属预期。`,
  );
  if (params.thinkMode === 'opensource') {
    sc.notes.push('opensource 模式已按 KVV 规则把期望值 +3（生成前缀的 channel 标记）。');
  }
  if (skippedVision) sc.notes.push(`${skippedVision} 个视觉用例因夹具准备失败被标记为 BLOCKED。`);

  return finish(
    sc,
    started,
    'prompt-tokens',
    'prompt token 计数',
    '验证端点上报的 usage.prompt_tokens 是否与参考分词器一致',
    'tests/prompt_tokens/',
  );
}

/** 把 fixture:// 图片地址替换为按用例尺寸缩放后的 base64 data URL */
async function materializeVision(request: Record<string, any>): Promise<Record<string, any>> {
  const clone = structuredClone(request);
  const walk = async (node: any): Promise<void> => {
    if (Array.isArray(node)) {
      for (const item of node) await walk(item);
      return;
    }
    if (!node || typeof node !== 'object') return;
    if (node.type === 'image_url' && typeof node.image_url?.url === 'string') {
      const url: string = node.image_url.url;
      if (url.startsWith('fixture://')) {
        const q = new URLSearchParams(url.slice(url.indexOf('?') + 1));
        const width = Number(q.get('width'));
        const height = Number(q.get('height'));
        node.image_url.url = await renderVisionFixture(width, height);
      }
    }
    for (const v of Object.values(node)) await walk(v);
  };
  await walk(clone);
  return clone;
}

/* ------------------------------ 收尾与调度 ------------------------------ */

function finish(
  sc: SuiteCtx,
  started: number,
  id: string,
  name: string,
  desc: string,
  source: string,
): KvvSuiteResult {
  const counts = emptyCounts();
  for (const c of sc.checks) counts[c.status]++;
  return {
    id,
    name,
    desc,
    source,
    durationMs: Date.now() - started,
    checks: sc.checks,
    counts,
    notes: sc.notes,
  };
}

export interface KvvSuiteDef {
  id: string;
  name: string;
  desc: string;
  source: string;
  /** 预估请求数，用于界面提示 */
  estimate: (p: KvvParams) => number;
  run: (ctx: KvvRunContext) => Promise<KvvSuiteResult>;
}

export const KVV_SUITES: KvvSuiteDef[] = [
  {
    id: 'params',
    name: '参数约束',
    desc: '不可变采样参数（temperature / top_p / 惩罚项 / n）的默认值应被接受、非法值应被拒绝',
    source: 'tests/params/',
    estimate: () => 31,
    run: suiteParams,
  },
  {
    id: 'tool-schema',
    name: '工具调用 JSON Schema',
    desc: '合法 MFJS Schema 应被接受，且返回的 arguments 必须符合该 Schema',
    source: 'tests/tool_call_json_schema/',
    estimate: (p) =>
      Math.round((p.schemaMaxCases + 59 + 1) * (p.schemaBothModes ? 2 : 1)),
    run: suiteToolSchema,
  },
  {
    id: 'toolcall-reject',
    name: '工具调用拒绝用例',
    desc: '畸形工具调用请求（缺少 function.name）必须被一致拒绝',
    source: 'tests/toolcall_reject_cases/',
    estimate: () => 3,
    run: suiteToolcallReject,
  },
  {
    id: 'k3-features',
    name: 'K3 特性契约',
    desc: '动态工具、response_format、tool_choice、stop 序列与思考 effort 的契约校验',
    source: 'tests/k3_features/',
    estimate: (p) => (p.featuresNegative ? 55 : 26),
    run: suiteK3Features,
  },
  {
    id: 'prompt-tokens',
    name: 'prompt token 计数',
    desc: '端点上报的 usage.prompt_tokens 应与参考分词器的期望常量一致',
    source: 'tests/prompt_tokens/',
    estimate: (p) => Math.min(p.tokenMaxCases, p.tokenIncludeVision ? 72 : 59),
    run: suitePromptTokens,
  },
];

export async function runKvvSuites(
  suiteIds: string[],
  ctx: KvvRunContext,
  onSuite?: (s: KvvSuiteResult, index: number, total: number) => void,
): Promise<KvvSuiteResult[]> {
  const defs = KVV_SUITES.filter((s) => suiteIds.includes(s.id));
  const out: KvvSuiteResult[] = [];
  for (let i = 0; i < defs.length; i++) {
    if (ctx.signal.aborted) break;
    const def = defs[i];
    ctx.log(`▶ KVV 预检：${def.name}`, 'info');
    const suite = await def.run(ctx);
    out.push(suite);
    onSuite?.(suite, i + 1, defs.length);
    const c = suite.counts;
    ctx.log(
      `✔ ${def.name} 完成：通过 ${c.pass}，失败 ${c.fail}，跳过 ${c.skip}，阻塞 ${c.blocked}，基础设施错误 ${c.infra_error}`,
      c.fail || c.infra_error ? 'warn' : 'success',
    );
  }
  return out;
}

/** 准入判定：预检是否全部通过（KVV 的 gate 语义） */
export function kvvGate(suites: KvvSuiteResult[]): {
  passed: boolean;
  reason: string;
  totals: Record<KvvStatus, number>;
} {
  const totals = emptyCounts();
  for (const s of suites) {
    for (const k of Object.keys(totals) as KvvStatus[]) totals[k] += s.counts[k];
  }
  if (!suites.length) {
    return { passed: false, reason: '未运行任何预检套件', totals };
  }
  if (totals.fail > 0) {
    return {
      passed: false,
      reason: `有 ${totals.fail} 项契约断言失败`,
      totals,
    };
  }
  if (totals.infra_error > 0) {
    return {
      passed: false,
      reason: `有 ${totals.infra_error} 项因网络或服务端错误无法判断，需先修环境再重跑`,
      totals,
    };
  }
  if (totals.pass === 0) {
    return { passed: false, reason: '没有任何用例实际通过，无法判定', totals };
  }
  return { passed: true, reason: '已完成的预检断言全部通过', totals };
}
