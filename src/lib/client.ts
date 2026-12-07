// OpenAI / Anthropic 兼容接口客户端：支持流式采集 TTFT、token 统计、工具调用

import type {
  ApiFormat,
  ChatMessage,
  EndpointConfig,
  ToolCall,
  ToolDef,
} from '../types';

export interface ChatOptions {
  messages: ChatMessage[];
  stream?: boolean;
  maxTokens?: number;
  temperature?: number;
  tools?: ToolDef[];
  signal?: AbortSignal;
  timeoutMs?: number;
  onDelta?: (text: string, isReasoning: boolean) => void;
  /** 覆盖思考开关：true/false 或指定 effort；不传则用 cfg.thinkingDefault */
  thinking?: boolean | 'low' | 'high' | 'max';
}

export interface ChatResult {
  ok: boolean;
  status?: number;
  error?: string;
  content: string;
  reasoning: string;
  toolCalls: ToolCall[];
  finishReason: string;
  ttftMs: number | null;
  totalMs: number;
  promptTokens: number;
  completionTokens: number;
  tokensEstimated: boolean;
  chunkCount: number;
  streamed: boolean;
}

function emptyResult(): ChatResult {
  return {
    ok: false,
    content: '',
    reasoning: '',
    toolCalls: [],
    finishReason: '',
    ttftMs: null,
    totalMs: 0,
    promptTokens: 0,
    completionTokens: 0,
    tokensEstimated: false,
    chunkCount: 0,
    streamed: false,
  };
}

/** 规范化基础地址：允许粘贴完整端点或仅域名 */
export function normalizeBaseUrl(raw: string, format: ApiFormat = 'openai'): string {
  let u = (raw || '').trim().replace(/\s+/g, '');
  if (!u) return '';
  u = u.replace(/\/+$/, '');
  u = u.replace(/\/chat\/completions$/i, '').replace(/\/messages$/i, '');
  try {
    const url = new URL(u);
    if (url.pathname === '' || url.pathname === '/') {
      u += '/v1';
    }
  } catch {
    // 非完整 URL 时保持原样，由 fetch 报错提示
  }
  void format;
  return u;
}

export function resolveUrl(cfg: EndpointConfig, path: string): string {
  const base = normalizeBaseUrl(cfg.baseUrl, cfg.format);
  const target = base + path;
  if (!cfg.useProxy) return target;
  const sep = cfg.proxyUrl.includes('?') ? '&' : '?';
  return `${cfg.proxyUrl}${sep}url=${encodeURIComponent(target)}`;
}

export function parseExtraHeaders(raw: string): {
  headers: Record<string, string>;
  error?: string;
} {
  const text = (raw || '').trim();
  if (!text) return { headers: {} };
  try {
    const obj = JSON.parse(text);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { headers: {}, error: '额外请求头必须是 JSON 对象' };
    }
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj)) headers[k] = String(v);
    return { headers };
  } catch (e) {
    return { headers: {}, error: `额外请求头 JSON 解析失败：${(e as Error).message}` };
  }
}

export function buildHeaders(cfg: EndpointConfig, json = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (json) headers['Content-Type'] = 'application/json';
  if (cfg.format === 'anthropic') {
    if (cfg.apiKey) headers['x-api-key'] = cfg.apiKey;
    headers['anthropic-version'] = '2023-06-01';
  } else if (cfg.apiKey) {
    headers['Authorization'] = `Bearer ${cfg.apiKey}`;
  }
  Object.assign(headers, parseExtraHeaders(cfg.extraHeaders).headers);
  return headers;
}

const CJK_RE = /[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]/;

/** 粗略 token 估算：中文约 1.2 token/字，英文约 4 字符/token */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  let cjk = 0;
  let other = 0;
  for (const ch of text) {
    if (CJK_RE.test(ch)) cjk++;
    else other++;
  }
  return Math.max(1, Math.round(cjk * 1.2 + other / 4));
}

export function estimateMessagesTokens(messages: ChatMessage[]): number {
  let sum = 3;
  for (const m of messages) {
    sum += 4 + estimateTokens(m.content || '');
    if (m.tool_calls) sum += 8 * m.tool_calls.length;
  }
  return sum;
}

function toOpenAIMessages(messages: ChatMessage[]) {
  return messages.map((m) => {
    const out: Record<string, unknown> = { role: m.role, content: m.content };
    if (m.name) out.name = m.name;
    if (m.tool_call_id) out.tool_call_id = m.tool_call_id;
    if (m.tool_calls?.length) {
      out.tool_calls = m.tool_calls.map((t) => ({
        id: t.id,
        type: 'function',
        function: { name: t.name, arguments: t.arguments },
      }));
      out.content = m.content || null;
    }
    return out;
  });
}

function toAnthropicMessages(messages: ChatMessage[]) {
  const system: string[] = [];
  const out: Record<string, unknown>[] = [];
  for (const m of messages) {
    if (m.role === 'system') {
      system.push(m.content);
      continue;
    }
    if (m.role === 'tool') {
      out.push({
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: m.tool_call_id || '',
            content: m.content,
          },
        ],
      });
      continue;
    }
    if (m.role === 'assistant' && m.tool_calls?.length) {
      const blocks: Record<string, unknown>[] = [];
      if (m.content) blocks.push({ type: 'text', text: m.content });
      for (const t of m.tool_calls) {
        let input: unknown = {};
        try {
          input = JSON.parse(t.arguments || '{}');
        } catch {
          input = {};
        }
        blocks.push({ type: 'tool_use', id: t.id, name: t.name, input });
      }
      out.push({ role: 'assistant', content: blocks });
      continue;
    }
    out.push({ role: m.role, content: m.content });
  }
  return { system: system.join('\n\n'), messages: out };
}

/**
 * 构造思考开关的请求参数（按 cfg.thinkingStyle 风格）：
 * - standard → reasoning_effort：关闭为 'none'，开启为指定 effort（默认 'high'）
 * - kimi → 私有 thinking 对象：{"type":"enabled"|"disabled","keep":"all","effort":...}
 * - template_kwargs → chat_template_kwargs.thinking
 */
export function thinkingBody(
  cfg: EndpointConfig,
  override?: boolean | 'low' | 'high' | 'max',
): Record<string, unknown> {
  const style = cfg.thinkingStyle;
  if (!style || style === 'none') return {};
  const v = override ?? cfg.thinkingDefault;
  const enabled = v !== false;
  const effort = typeof v === 'string' ? v : 'high';
  if (style === 'standard') {
    return enabled ? { reasoning_effort: effort } : { reasoning_effort: 'none' };
  }
  if (style === 'kimi') {
    return enabled
      ? { thinking: { type: 'enabled', keep: 'all', effort } }
      : { thinking: { type: 'disabled' } };
  }
  return { chat_template_kwargs: { thinking: enabled } };
}

function buildBody(
  cfg: EndpointConfig,
  opts: ChatOptions,
  stream: boolean,
  withStreamUsage: boolean,
): Record<string, unknown> {
  const maxTokens = opts.maxTokens ?? cfg.maxTokens;
  const temperature = opts.temperature ?? cfg.temperature;

  if (cfg.format === 'anthropic') {
    const { system, messages } = toAnthropicMessages(opts.messages);
    const body: Record<string, unknown> = {
      model: cfg.model,
      max_tokens: maxTokens,
      messages,
      stream,
    };
    if (system) body.system = system;
    if (temperature !== undefined && temperature !== null) body.temperature = temperature;
    if (opts.tools?.length) {
      body.tools = opts.tools.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: t.parameters,
      }));
    }
    return body;
  }

  const body: Record<string, unknown> = {
    model: cfg.model,
    messages: toOpenAIMessages(opts.messages),
    stream,
    ...thinkingBody(cfg, opts.thinking),
  };
  if (cfg.reasoningMode) {
    body.max_completion_tokens = maxTokens;
  } else {
    body.max_tokens = maxTokens;
    if (temperature !== undefined && temperature !== null) body.temperature = temperature;
  }
  if (stream && withStreamUsage) body.stream_options = { include_usage: true };
  if (opts.tools?.length) {
    body.tools = opts.tools.map((t) => ({
      type: 'function',
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }));
    body.tool_choice = 'auto';
  }
  return body;
}

function extractErrorMessage(text: string, status: number): string {
  const trimmed = (text || '').trim();
  if (!trimmed) return `HTTP ${status}`;
  try {
    const json = JSON.parse(trimmed);
    const msg =
      json?.error?.message ??
      json?.message ??
      json?.error ??
      (typeof json?.error === 'string' ? json.error : undefined);
    if (msg) return `HTTP ${status}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`;
  } catch {
    // 非 JSON 响应
  }
  return `HTTP ${status}: ${trimmed.slice(0, 300)}`;
}

interface StreamAccum {
  content: string;
  reasoning: string;
  toolCalls: ToolCall[];
  finishReason: string;
  chunkCount: number;
  promptTokens: number;
  completionTokens: number;
  hasUsage: boolean;
}

async function consumeSSE(
  resp: Response,
  format: ApiFormat,
  acc: StreamAccum,
  onFirst: () => void,
  onDelta?: (text: string, isReasoning: boolean) => void,
): Promise<void> {
  const reader = resp.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const handleChunk = (json: any) => {
    acc.chunkCount++;
    if (format === 'anthropic') {
      const type = json?.type;
      if (type === 'message_start') {
        const u = json?.message?.usage;
        if (u) {
          acc.hasUsage = true;
          acc.promptTokens = u.input_tokens ?? 0;
          acc.completionTokens = u.output_tokens ?? 0;
        }
      } else if (type === 'content_block_start') {
        const block = json?.content_block;
        if (block?.type === 'tool_use') {
          acc.toolCalls.push({ id: block.id || '', name: block.name || '', arguments: '' });
          onFirst();
        }
      } else if (type === 'content_block_delta') {
        const d = json?.delta || {};
        if (d.type === 'text_delta' && typeof d.text === 'string') {
          acc.content += d.text;
          onFirst();
          onDelta?.(d.text, false);
        } else if (d.type === 'thinking_delta' && typeof d.thinking === 'string') {
          acc.reasoning += d.thinking;
          onFirst();
          onDelta?.(d.thinking, true);
        } else if (d.type === 'input_json_delta' && typeof d.partial_json === 'string') {
          const last = acc.toolCalls[acc.toolCalls.length - 1];
          if (last) last.arguments += d.partial_json;
        }
      } else if (type === 'message_delta') {
        if (json?.delta?.stop_reason) acc.finishReason = json.delta.stop_reason;
        const u = json?.usage;
        if (u) {
          acc.hasUsage = true;
          if (u.output_tokens != null) acc.completionTokens = u.output_tokens;
          if (u.input_tokens != null) acc.promptTokens = u.input_tokens;
        }
      } else if (type === 'error') {
        throw new Error(json?.error?.message || '流式响应返回错误');
      }
      return;
    }

    // OpenAI 兼容格式
    const choice = json?.choices?.[0];
    const delta = choice?.delta ?? choice?.message ?? {};
    if (typeof delta.content === 'string' && delta.content) {
      acc.content += delta.content;
      onFirst();
      onDelta?.(delta.content, false);
    }
    const rc = delta.reasoning_content ?? delta.reasoning;
    if (typeof rc === 'string' && rc) {
      acc.reasoning += rc;
      onFirst();
      onDelta?.(rc, true);
    }
    if (Array.isArray(delta.tool_calls)) {
      for (const tc of delta.tool_calls) {
        const idx = typeof tc.index === 'number' ? tc.index : acc.toolCalls.length;
        if (!acc.toolCalls[idx]) {
          acc.toolCalls[idx] = { id: tc.id || '', name: '', arguments: '' };
        }
        const target = acc.toolCalls[idx];
        if (tc.id) target.id = tc.id;
        if (tc.function?.name) target.name += tc.function.name;
        if (typeof tc.function?.arguments === 'string') target.arguments += tc.function.arguments;
        onFirst();
      }
    }
    if (choice?.finish_reason) acc.finishReason = choice.finish_reason;
    if (json?.usage) {
      acc.hasUsage = true;
      acc.promptTokens = json.usage.prompt_tokens ?? acc.promptTokens;
      acc.completionTokens = json.usage.completion_tokens ?? acc.completionTokens;
    }
  };

  const processLine = (line: string) => {
    const t = line.trim();
    if (!t || t.startsWith(':')) return;
    if (!t.startsWith('data:')) return;
    const payload = t.slice(5).trim();
    if (payload === '[DONE]') return;
    try {
      handleChunk(JSON.parse(payload));
    } catch {
      // 忽略无法解析的分片
    }
  };

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl);
      buffer = buffer.slice(nl + 1);
      processLine(line);
    }
  }
  if (buffer.trim()) processLine(buffer);
}

function parseNonStream(json: any, format: ApiFormat, acc: StreamAccum): void {
  acc.chunkCount = 1;
  if (format === 'anthropic') {
    const blocks: any[] = json?.content ?? [];
    for (const b of blocks) {
      if (b?.type === 'text') acc.content += b.text ?? '';
      else if (b?.type === 'thinking') acc.reasoning += b.thinking ?? '';
      else if (b?.type === 'tool_use') {
        acc.toolCalls.push({
          id: b.id || '',
          name: b.name || '',
          arguments: JSON.stringify(b.input ?? {}),
        });
      }
    }
    acc.finishReason = json?.stop_reason ?? '';
    if (json?.usage) {
      acc.hasUsage = true;
      acc.promptTokens = json.usage.input_tokens ?? 0;
      acc.completionTokens = json.usage.output_tokens ?? 0;
    }
    return;
  }
  const msg = json?.choices?.[0]?.message ?? {};
  acc.content = typeof msg.content === 'string' ? msg.content : '';
  acc.reasoning = msg.reasoning_content ?? msg.reasoning ?? '';
  if (Array.isArray(msg.tool_calls)) {
    for (const tc of msg.tool_calls) {
      acc.toolCalls.push({
        id: tc.id || '',
        name: tc.function?.name || '',
        arguments: tc.function?.arguments || '{}',
      });
    }
  }
  acc.finishReason = json?.choices?.[0]?.finish_reason ?? '';
  if (json?.usage) {
    acc.hasUsage = true;
    acc.promptTokens = json.usage.prompt_tokens ?? 0;
    acc.completionTokens = json.usage.completion_tokens ?? 0;
  }
}

function mapError(e: unknown, timeoutMs: number, external?: AbortSignal): string {
  const err = e as Error;
  if (err?.name === 'TimeoutError' || (err?.name === 'AbortError' && !external?.aborted)) {
    return `请求超时（超过 ${timeoutMs} ms）`;
  }
  if (err?.name === 'AbortError') return '请求已取消';
  if (err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(err?.message || '')) {
    return '网络请求失败：可能是 CORS 跨域限制、地址不可达或证书问题。可在左侧开启「本地代理」后重试。';
  }
  return err?.message || String(e);
}

/** 发起一次对话请求 */
export async function chat(cfg: EndpointConfig, opts: ChatOptions): Promise<ChatResult> {
  const res = emptyResult();
  const started = performance.now();
  const stream = !!opts.stream;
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

  const acc: StreamAccum = {
    content: '',
    reasoning: '',
    toolCalls: [],
    finishReason: '',
    chunkCount: 0,
    promptTokens: 0,
    completionTokens: 0,
    hasUsage: false,
  };
  const onFirst = () => {
    if (res.ttftMs === null) res.ttftMs = performance.now() - started;
  };

  const path = cfg.format === 'anthropic' ? '/messages' : '/chat/completions';
  let withStreamUsage = true;

  try {
    let resp: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const body = buildBody(cfg, opts, stream, withStreamUsage);
      resp = await fetch(resolveUrl(cfg, path), {
        method: 'POST',
        headers: buildHeaders(cfg),
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!resp.ok && stream && withStreamUsage && resp.status === 400) {
        const text = await resp.text();
        if (/stream_options|include_usage/i.test(text)) {
          withStreamUsage = false;
          continue;
        }
        res.status = resp.status;
        res.error = extractErrorMessage(text, resp.status);
        return res;
      }
      break;
    }
    if (!resp) return res;

    res.status = resp.status;
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      res.error = extractErrorMessage(text, resp.status);
      return res;
    }

    const ctype = resp.headers.get('content-type') || '';
    const isSSE =
      stream && !!resp.body && (ctype.includes('event-stream') || !ctype.includes('json'));

    if (isSSE) {
      res.streamed = true;
      await consumeSSE(resp, cfg.format, acc, onFirst, opts.onDelta);
    } else {
      const json = await resp.json();
      parseNonStream(json, cfg.format, acc);
    }

    res.content = acc.content;
    res.reasoning = acc.reasoning;
    res.toolCalls = acc.toolCalls.filter(Boolean);
    res.finishReason = acc.finishReason;
    res.chunkCount = acc.chunkCount;
    res.streamed = res.streamed && acc.chunkCount > 1;
    if (acc.hasUsage) {
      res.promptTokens = acc.promptTokens;
      res.completionTokens = acc.completionTokens;
      res.tokensEstimated = false;
    } else {
      res.promptTokens = estimateMessagesTokens(opts.messages);
      res.completionTokens = estimateTokens(acc.content + acc.reasoning);
      res.tokensEstimated = true;
    }
    res.ok = true;
    return res;
  } catch (e) {
    res.error = mapError(e, timeoutMs, opts.signal);
    return res;
  } finally {
    clearTimeout(timer);
    if (opts.signal) opts.signal.removeEventListener('abort', onAbort);
    res.totalMs = performance.now() - started;
  }
}

/** 拉取模型列表 */
export async function listModels(
  cfg: EndpointConfig,
  signal?: AbortSignal,
): Promise<{ ok: boolean; models: string[]; error?: string }> {
  try {
    const resp = await fetch(resolveUrl(cfg, '/models'), {
      method: 'GET',
      headers: buildHeaders(cfg, false),
      signal,
    });
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      return { ok: false, models: [], error: extractErrorMessage(text, resp.status) };
    }
    const json = await resp.json();
    const arr: any[] = json?.data ?? json?.models ?? (Array.isArray(json) ? json : []);
    const models = arr
      .map((m) => (typeof m === 'string' ? m : m?.id ?? m?.name))
      .filter((x): x is string => typeof x === 'string' && !!x);
    return { ok: true, models };
  } catch (e) {
    return { ok: false, models: [], error: mapError(e, cfg.timeoutMs, signal) };
  }
}

export function maskKey(key: string): string {
  if (!key) return '(未填写)';
  if (key.length <= 10) return `${key.slice(0, 2)}****`;
  return `${key.slice(0, 6)}****${key.slice(-4)}`;
}
