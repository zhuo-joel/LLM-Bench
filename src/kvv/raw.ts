// KVV 原始请求层：与 KVV 的 pytest 套件一样，需要精确控制请求体字节与 HTTP 状态码。
// 与 lib/client.ts 的 chat() 不同，这里不做任何参数改写、不自动重试、不吞掉错误体。

import { buildHeaders, resolveUrl } from '../lib/client';
import type { EndpointConfig } from '../types';

/** 一次原始请求的完整结果 */
export interface RawResult {
  /** 是否拿到了 HTTP 响应（网络层失败时为 false） */
  reached: boolean;
  status: number;
  /** 响应体原文（截断到 4000 字符） */
  text: string;
  json: any | null;
  /** 网络层错误（超时 / CORS / 中止） */
  networkError?: string;
  totalMs: number;
  /** 流式重组结果 */
  content: string;
  reasoning: string;
  toolCalls: { id: string; name: string; arguments: string }[];
  finishReason: string;
  /** usage.prompt_tokens（流式从 choices[].usage 或顶层 usage 读取） */
  promptTokens: number | null;
  usage: any | null;
  chunkCount: number;
}

function emptyRaw(): RawResult {
  return {
    reached: false,
    status: 0,
    text: '',
    json: null,
    totalMs: 0,
    content: '',
    reasoning: '',
    toolCalls: [],
    finishReason: '',
    promptTokens: null,
    usage: null,
    chunkCount: 0,
  };
}

export interface RawOptions {
  /** 直接给出的 JSON 字符串（用于需要字节级一致的用例）；与 body 二选一 */
  rawBody?: string;
  body?: Record<string, unknown>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

/** 从一段 SSE 文本里重组出与非流式等价的响应 */
function accumulate(chunks: any[], acc: RawResult): void {
  for (const chunk of chunks) {
    acc.chunkCount++;
    if (chunk?.usage) {
      acc.usage = chunk.usage;
      if (typeof chunk.usage.prompt_tokens === 'number') acc.promptTokens = chunk.usage.prompt_tokens;
    }
    for (const choice of chunk?.choices ?? []) {
      if (choice?.usage) {
        acc.usage = choice.usage;
        if (typeof choice.usage.prompt_tokens === 'number') {
          acc.promptTokens = choice.usage.prompt_tokens;
        }
      }
      if (choice?.finish_reason) acc.finishReason = choice.finish_reason;
      const delta = choice?.delta ?? {};
      if (typeof delta.content === 'string' && delta.content) acc.content += delta.content;
      const rc = delta.reasoning_content ?? delta.reasoning;
      if (typeof rc === 'string' && rc) acc.reasoning += rc;
      for (const tc of delta.tool_calls ?? []) {
        const idx = typeof tc.index === 'number' ? tc.index : acc.toolCalls.length;
        if (!acc.toolCalls[idx]) acc.toolCalls[idx] = { id: '', name: '', arguments: '' };
        const slot = acc.toolCalls[idx];
        if (tc.id) slot.id = tc.id;
        if (typeof tc.function?.name === 'string') slot.name += tc.function.name;
        if (typeof tc.function?.arguments === 'string') slot.arguments += tc.function.arguments;
      }
    }
  }
  acc.toolCalls = acc.toolCalls.filter(Boolean);
}

function parseSSE(text: string): any[] {
  const out: any[] = [];
  for (const line of text.split('\n')) {
    const t = line.trim();
    if (!t.startsWith('data:')) continue;
    const payload = t.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    try {
      out.push(JSON.parse(payload));
    } catch {
      // 忽略无法解析的分片
    }
  }
  return out;
}

/** 发起一次原始 chat/completions 请求 */
export async function rawChat(cfg: EndpointConfig, opts: RawOptions): Promise<RawResult> {
  const res = emptyRaw();
  const started = performance.now();
  const timeoutMs = opts.timeoutMs ?? cfg.timeoutMs;
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new DOMException('timeout', 'TimeoutError')),
    timeoutMs,
  );
  const onAbort = () => controller.abort(opts.signal?.reason);
  if (opts.signal) {
    if (opts.signal.aborted) onAbort();
    else opts.signal.addEventListener('abort', onAbort, { once: true });
  }

  const payload = opts.rawBody ?? JSON.stringify(opts.body ?? {});
  const wantsStream = /"stream"\s*:\s*true/.test(payload);

  try {
    const resp = await fetch(resolveUrl(cfg, '/chat/completions'), {
      method: 'POST',
      headers: buildHeaders(cfg),
      body: payload,
      signal: controller.signal,
    });
    res.reached = true;
    res.status = resp.status;
    const text = await resp.text().catch(() => '');
    res.text = text.slice(0, 4000);

    if (wantsStream && resp.ok) {
      accumulate(parseSSE(text), res);
      // 流式响应没有完整 JSON，json 留空
    } else {
      try {
        res.json = text ? JSON.parse(text) : null;
      } catch {
        res.json = null;
      }
      if (res.json) {
        const msg = res.json?.choices?.[0]?.message ?? {};
        res.content = typeof msg.content === 'string' ? msg.content : '';
        res.reasoning = msg.reasoning_content ?? msg.reasoning ?? '';
        res.finishReason = res.json?.choices?.[0]?.finish_reason ?? '';
        for (const tc of msg.tool_calls ?? []) {
          res.toolCalls.push({
            id: tc.id ?? '',
            name: tc.function?.name ?? '',
            arguments:
              typeof tc.function?.arguments === 'string'
                ? tc.function.arguments
                : JSON.stringify(tc.function?.arguments ?? {}),
          });
        }
        const usage = res.json?.usage ?? res.json?.choices?.[0]?.usage ?? null;
        if (usage) {
          res.usage = usage;
          if (typeof usage.prompt_tokens === 'number') res.promptTokens = usage.prompt_tokens;
        }
      }
    }
    return res;
  } catch (e) {
    const err = e as Error;
    if (err?.name === 'TimeoutError' || (err?.name === 'AbortError' && !opts.signal?.aborted)) {
      res.networkError = `请求超时（超过 ${timeoutMs} ms）`;
    } else if (err?.name === 'AbortError') {
      res.networkError = '请求已取消';
    } else if (
      err instanceof TypeError ||
      /failed to fetch|networkerror|load failed/i.test(err?.message || '')
    ) {
      res.networkError =
        '网络请求失败：可能是 CORS 跨域限制、地址不可达或证书问题。可在左侧开启「本地代理」后重试。';
    } else {
      res.networkError = err?.message || String(e);
    }
    return res;
  } finally {
    clearTimeout(timer);
    if (opts.signal) opts.signal.removeEventListener('abort', onAbort);
    res.totalMs = performance.now() - started;
  }
}

/* --------------------------- 思考模式参数构造 --------------------------- */

export type ThinkMode = 'kimi' | 'opensource';
export type Effort = 'low' | 'high' | 'max';

/**
 * 与 KVV `tests/helper.py::get_thinking_extra_body` 等价：
 * - kimi 模式：私有 `thinking` 对象
 * - opensource 模式：标准 `reasoning_effort`（或 chat_template_kwargs）
 */
export function thinkingExtraBody(
  thinking: boolean,
  mode: ThinkMode,
  effort?: Effort | null,
  enableEffort = true,
): Record<string, unknown> {
  if (!enableEffort) {
    return mode === 'opensource'
      ? { chat_template_kwargs: { thinking } }
      : { thinking: { type: thinking ? 'enabled' : 'disabled' } };
  }
  const eff = thinking ? (effort ?? null) : 'none';
  if (mode === 'opensource') {
    return eff ? { reasoning_effort: eff } : {};
  }
  if (!thinking) return { thinking: { type: 'disabled' } };
  if (eff && eff !== 'none') {
    return { thinking: { type: 'enabled', keep: 'all', effort: eff } };
  }
  return { thinking: { type: 'enabled', keep: 'all' } };
}

/** 输出上限的线上参数名：部分端点只接受 max_completion_tokens */
export type TokenParam = 'max_tokens' | 'max_completion_tokens';

export function tokenField(param: TokenParam, n: number): Record<string, number> {
  return { [param]: n };
}
