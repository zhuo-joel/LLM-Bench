// src/lib/client.ts
/** 规范化基础地址：允许粘贴完整端点或仅域名 */
function normalizeBaseUrl(raw, format = "openai") {
	let u = (raw || "").trim().replace(/\s+/g, "");
	if (!u) return "";
	u = u.replace(/\/+$/, "");
	u = u.replace(/\/chat\/completions$/i, "").replace(/\/messages$/i, "");
	try {
		const url = new URL(u);
		if (url.pathname === "" || url.pathname === "/") u += "/v1";
	} catch {}
	return u;
}
function resolveUrl(cfg, path) {
	const target = normalizeBaseUrl(cfg.baseUrl, cfg.format) + path;
	if (!cfg.useProxy) return target;
	const sep = cfg.proxyUrl.includes("?") ? "&" : "?";
	return `${cfg.proxyUrl}${sep}url=${encodeURIComponent(target)}`;
}
function parseExtraHeaders(raw) {
	const text = (raw || "").trim();
	if (!text) return { headers: {} };
	try {
		const obj = JSON.parse(text);
		if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {
			headers: {},
			error: "额外请求头必须是 JSON 对象"
		};
		const headers = {};
		for (const [k, v] of Object.entries(obj)) headers[k] = String(v);
		return { headers };
	} catch (e) {
		return {
			headers: {},
			error: `额外请求头 JSON 解析失败：${e.message}`
		};
	}
}
function buildHeaders(cfg, json = true) {
	const headers = {};
	if (json) headers["Content-Type"] = "application/json";
	if (cfg.format === "anthropic") {
		if (cfg.apiKey) headers["x-api-key"] = cfg.apiKey;
		headers["anthropic-version"] = "2023-06-01";
	} else if (cfg.apiKey) headers["Authorization"] = `Bearer ${cfg.apiKey}`;
	Object.assign(headers, parseExtraHeaders(cfg.extraHeaders).headers);
	return headers;
}
// src/kvv/raw.ts
function emptyRaw() {
	return {
		reached: false,
		status: 0,
		text: "",
		json: null,
		totalMs: 0,
		content: "",
		reasoning: "",
		toolCalls: [],
		finishReason: "",
		promptTokens: null,
		usage: null,
		chunkCount: 0
	};
}
/** 从一段 SSE 文本里重组出与非流式等价的响应（OpenAI 分片格式） */
function accumulate(chunks, acc) {
	for (const chunk of chunks) {
		acc.chunkCount++;
		if (chunk?.usage) {
			acc.usage = chunk.usage;
			if (typeof chunk.usage.prompt_tokens === "number") acc.promptTokens = chunk.usage.prompt_tokens;
		}
		for (const choice of chunk?.choices ?? []) {
			if (choice?.usage) {
				acc.usage = choice.usage;
				if (typeof choice.usage.prompt_tokens === "number") acc.promptTokens = choice.usage.prompt_tokens;
			}
			if (choice?.finish_reason) acc.finishReason = choice.finish_reason;
			const delta = choice?.delta ?? {};
			if (typeof delta.content === "string" && delta.content) acc.content += delta.content;
			const rc = delta.reasoning_content ?? delta.reasoning;
			if (typeof rc === "string" && rc) acc.reasoning += rc;
			for (const tc of delta.tool_calls ?? []) {
				const idx = typeof tc.index === "number" ? tc.index : acc.toolCalls.length;
				if (!acc.toolCalls[idx]) acc.toolCalls[idx] = {
					id: "",
					name: "",
					arguments: ""
				};
				const slot = acc.toolCalls[idx];
				if (tc.id) slot.id = tc.id;
				if (typeof tc.function?.name === "string") slot.name += tc.function.name;
				if (typeof tc.function?.arguments === "string") slot.arguments += tc.function.arguments;
			}
		}
	}
	acc.toolCalls = acc.toolCalls.filter(Boolean);
}
/** Anthropic SSE 事件流重组（message_start / content_block_* / message_delta） */
function accumulateAnthropic(chunks, acc) {
	for (const chunk of chunks) {
		acc.chunkCount++;
		const type = chunk?.type;
		if (type === "message_start") {
			const u = chunk?.message?.usage;
			if (u) {
				acc.usage = {
					...acc.usage ?? {},
					...u
				};
				if (typeof u.input_tokens === "number") acc.promptTokens = u.input_tokens;
			}
		} else if (type === "content_block_start") {
			const block = chunk?.content_block;
			if (block?.type === "tool_use") acc.toolCalls.push({
				id: block.id || "",
				name: block.name || "",
				arguments: ""
			});
		} else if (type === "content_block_delta") {
			const d = chunk?.delta || {};
			if (d.type === "text_delta" && typeof d.text === "string") acc.content += d.text;
			else if (d.type === "thinking_delta" && typeof d.thinking === "string") acc.reasoning += d.thinking;
			else if (d.type === "input_json_delta" && typeof d.partial_json === "string") {
				const last = acc.toolCalls[acc.toolCalls.length - 1];
				if (last) last.arguments += d.partial_json;
			}
		} else if (type === "message_delta") {
			if (chunk?.delta?.stop_reason) acc.finishReason = chunk.delta.stop_reason;
			const u = chunk?.usage;
			if (u) {
				acc.usage = {
					...acc.usage ?? {},
					...u
				};
				if (typeof u.input_tokens === "number") acc.promptTokens = u.input_tokens;
			}
		}
	}
}
function parseSSE(text) {
	const out = [];
	for (const line of text.split("\n")) {
		const t = line.trim();
		if (!t.startsWith("data:")) continue;
		const payload = t.slice(5).trim();
		if (!payload || payload === "[DONE]") continue;
		try {
			out.push(JSON.parse(payload));
		} catch {}
	}
	return out;
}
/** OpenAI 风格 content（字符串或 parts 数组）转 Anthropic content blocks */
function anthConvertContent(content) {
	if (content == null || typeof content === "string") return content ?? "";
	if (!Array.isArray(content)) return content;
	const blocks = [];
	for (const p of content) if (p?.type === "text") blocks.push({
		type: "text",
		text: p.text
	});
	else if (p?.type === "image_url") {
		const url = String(p.image_url?.url ?? "");
		const m = url.match(/^data:([^;]+);base64,(.+)$/);
		if (m) blocks.push({
			type: "image",
			source: {
				type: "base64",
				media_type: m[1],
				data: m[2]
			}
		});
		else blocks.push({
			type: "image",
			source: {
				type: "url",
				url
			}
		});
	} else blocks.push(p);
	return blocks;
}
/** 把 OpenAI 风格请求体转换为 Anthropic Messages 请求体（供验收套件复用同一套探测逻辑） */
function toAnthropicBody(body) {
	const out = {
		model: body.model,
		max_tokens: body.max_tokens ?? body.max_completion_tokens ?? 1024,
		messages: []
	};
	const messages = out.messages;
	const sysParts = [];
	for (const m of body.messages ?? []) {
		if (m.role === "system") {
			sysParts.push(String(m.content ?? ""));
			continue;
		}
		if (m.role === "tool") {
			messages.push({
				role: "user",
				content: [{
					type: "tool_result",
					tool_use_id: m.tool_call_id || "",
					content: m.content ?? ""
				}]
			});
			continue;
		}
		if (m.role === "assistant" && Array.isArray(m.tool_calls) && m.tool_calls.length) {
			const blocks = [];
			if (m.content) blocks.push({
				type: "text",
				text: m.content
			});
			for (const t of m.tool_calls) {
				let input = {};
				try {
					input = JSON.parse(t.arguments || "{}");
				} catch {
					input = {};
				}
				blocks.push({
					type: "tool_use",
					id: t.id || "call_1",
					name: t.name ?? t.function?.name,
					input
				});
			}
			messages.push({
				role: "assistant",
				content: blocks
			});
			continue;
		}
		messages.push({
			role: m.role,
			content: anthConvertContent(m.content)
		});
	}
	if (sysParts.length) out.system = sysParts.join("\n\n");
	if (typeof body.temperature === "number") out.temperature = body.temperature;
	if (body.stream === true) out.stream = true;
	if (Array.isArray(body.tools)) out.tools = body.tools.map((t) => {
		const fn = t.function ?? t;
		return {
			name: fn.name,
			description: fn.description ?? "",
			input_schema: fn.parameters ?? fn.input_schema ?? { type: "object" }
		};
	});
	const ch = body.tool_choice;
	if (ch !== void 0) {
		if (ch === "auto") out.tool_choice = { type: "auto" };
		else if (ch === "none") out.tool_choice = { type: "none" };
		else if (ch === "required") out.tool_choice = { type: "any" };
		else if (ch?.type === "function") out.tool_choice = {
			type: "tool",
			name: (ch.function ?? {}).name
		};
	}
	return out;
}
/** 发起一次原始请求（按端点格式自动选择 /chat/completions 或 /messages） */
async function rawChat(cfg, opts) {
	const res = emptyRaw();
	const started = performance.now();
	const timeoutMs = opts.timeoutMs ?? cfg.timeoutMs;
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(new DOMException("timeout", "TimeoutError")), timeoutMs);
	const onAbort = () => controller.abort(opts.signal?.reason);
	if (opts.signal) {
		if (opts.signal.aborted) onAbort();
		else opts.signal.addEventListener("abort", onAbort, { once: true });
	}
	const anthropic = cfg.format === "anthropic";
	const payload = anthropic ? JSON.stringify(toAnthropicBody(opts.body ?? {})) : opts.rawBody ?? JSON.stringify(opts.body ?? {});
	const wantsStream = /"stream"\s*:\s*true/.test(payload);
	const path = anthropic ? "/messages" : "/chat/completions";
	try {
		const resp = await fetch(resolveUrl(cfg, path), {
			method: "POST",
			headers: buildHeaders(cfg),
			body: payload,
			signal: controller.signal
		});
		res.reached = true;
		res.status = resp.status;
		const text = await resp.text().catch(() => "");
		res.text = text.slice(0, 4e3);
		if (wantsStream && resp.ok) {
			const chunks = parseSSE(text);
			if (anthropic) accumulateAnthropic(chunks, res);
			else accumulate(chunks, res);
		} else {
			try {
				res.json = text ? JSON.parse(text) : null;
			} catch {
				res.json = null;
			}
			if (res.json) {
				if (anthropic) {
					for (const b of res.json?.content ?? []) if (b?.type === "text") res.content += b.text ?? "";
					else if (b?.type === "thinking") res.reasoning += b.thinking ?? "";
					else if (b?.type === "tool_use") res.toolCalls.push({
						id: b.id ?? "",
						name: b.name ?? "",
						arguments: JSON.stringify(b.input ?? {})
					});
					res.finishReason = res.json?.stop_reason ?? "";
					const usage = res.json?.usage ?? null;
					if (usage) {
						res.usage = usage;
						if (typeof usage.input_tokens === "number") res.promptTokens = usage.input_tokens;
					}
				} else {
					const msg = res.json?.choices?.[0]?.message ?? {};
					res.content = typeof msg.content === "string" ? msg.content : "";
					res.reasoning = msg.reasoning_content ?? msg.reasoning ?? "";
					res.finishReason = res.json?.choices?.[0]?.finish_reason ?? "";
					for (const tc of msg.tool_calls ?? []) res.toolCalls.push({
						id: tc.id ?? "",
						name: tc.function?.name ?? "",
						arguments: typeof tc.function?.arguments === "string" ? tc.function.arguments : JSON.stringify(tc.function?.arguments ?? {})
					});
					const usage = res.json?.usage ?? res.json?.choices?.[0]?.usage ?? null;
					if (usage) {
						res.usage = usage;
						if (typeof usage.prompt_tokens === "number") res.promptTokens = usage.prompt_tokens;
					}
				}
			}
		}
		return res;
	} catch (e) {
		const err = e;
		if (err?.name === "TimeoutError" || err?.name === "AbortError" && !opts.signal?.aborted) res.networkError = `请求超时（超过 ${timeoutMs} ms）`;
		else if (err?.name === "AbortError") res.networkError = "请求已取消";
		else if (err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(err?.message || "")) res.networkError = "网络请求失败：可能是 CORS 跨域限制、地址不可达或证书问题。可在左侧开启「本地代理」后重试。";
		else res.networkError = err?.message || String(e);
		return res;
	} finally {
		clearTimeout(timer);
		if (opts.signal) opts.signal.removeEventListener("abort", onAbort);
		res.totalMs = performance.now() - started;
	}
}
/**
* 与 KVV `tests/helper.py::get_thinking_extra_body` 等价：
* - kimi 模式：私有 `thinking` 对象
* - opensource 模式：标准 `reasoning_effort`（或 chat_template_kwargs）
*/
function thinkingExtraBody(thinking, mode, effort, enableEffort = true) {
	if (!enableEffort) return mode === "opensource" ? { chat_template_kwargs: { thinking } } : { thinking: { type: thinking ? "enabled" : "disabled" } };
	const eff = thinking ? effort ?? null : "none";
	if (mode === "opensource") return eff ? { reasoning_effort: eff } : {};
	if (!thinking) return { thinking: { type: "disabled" } };
	if (eff && eff !== "none") return { thinking: {
		type: "enabled",
		keep: "all",
		effort: eff
	} };
	return { thinking: {
		type: "enabled",
		keep: "all"
	} };
}
// src/kvv/data/vision-fixture.ts
var VISION_FIXTURE_PNG_BASE64 = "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";
// src/kvv/vision.ts
var cachedImage = null;
function loadFixture() {
	if (cachedImage) return Promise.resolve(cachedImage);
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.onload = () => {
			cachedImage = img;
			resolve(img);
		};
		img.onerror = () => reject(/* @__PURE__ */ new Error("内置视觉夹具图片解码失败"));
		img.src = `data:image/png;base64,${VISION_FIXTURE_PNG_BASE64}`;
	});
}
async function renderVisionFixture(width, height) {
	if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) throw new Error(`夹具尺寸无效：${width}x${height}`);
	if (width > 4096 || height > 4096) throw new Error(`夹具尺寸超出上限 4096：${width}x${height}`);
	const img = await loadFixture();
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const g = canvas.getContext("2d");
	if (!g) throw new Error("浏览器不支持 Canvas 2D");
	g.imageSmoothingEnabled = false;
	g.drawImage(img, 0, 0, width, height);
	return canvas.toDataURL("image/png");
}
// src/acceptance/suites.ts
var DEFAULT_ACC_PARAMS = {
	thinkingStyle: "auto",
	webSearchBody: "",
	oversizeImagePx: 4096
};
function emptyCounts() {
	return {
		pass: 0,
		fail: 0,
		skip: 0,
		manual: 0,
		infra_error: 0
	};
}
function truncate(s, n = 240) {
	const v = (s || "").replace(/\n/g, "\\n");
	return v.length <= n ? v : `${v.slice(0, n - 3)}...`;
}
function isInfra(r) {
	if (!r.reached) return true;
	if (r.status === 429 || r.status >= 500) return true;
	return false;
}
function infraDetail(r) {
	if (!r.reached) return r.networkError || "网络层失败";
	return `HTTP ${r.status}：${truncate(r.text, 160)}`;
}
function push(sc, c) {
	const check = {
		...c,
		durationMs: c.durationMs ?? 0
	};
	sc.checks.push(check);
	sc.ctx.onCheck?.(sc.suiteId, check);
}
function call(sc, body, cfgOverride) {
	return rawChat({
		...sc.ctx.cfg,
		...cfgOverride
	}, {
		body,
		signal: sc.ctx.signal
	});
}
function finish(sc, started, id, name, desc, requirement) {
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
		notes: sc.notes
	};
}
/** 是否为 Anthropic Messages 格式端点 */
function isAnthropic(sc) {
	return sc.ctx.cfg.format === "anthropic";
}
/** 协议专属套件守卫：response_format / mid-system / 思考开关 等仅 OpenAI 协议可探测的项目跳过 */
function guardOpenAIOnly(sc, reason) {
	if (!isAnthropic(sc)) return true;
	push(sc, {
		id: `${sc.suiteId}.format.skip`,
		name: "协议格式",
		status: "skip",
		detail: `${reason}，该探测项仅适用于 OpenAI 兼容协议；Anthropic 端点请人工验证对应能力。`,
		expect: "OpenAI 兼容协议专属探测"
	});
	return false;
}
function baseBody(sc) {
	return { model: sc.ctx.cfg.model };
}
var VALID_FINISH = /* @__PURE__ */ new Set([
	"stop",
	"length",
	"tool_calls",
	"tool_use",
	"end_turn",
	"max_tokens"
]);
function validFinish(r) {
	return VALID_FINISH.has(r.finishReason);
}
async function suiteAuth(ctx) {
	const sc = {
		ctx,
		suiteId: "auth-security",
		checks: [],
		notes: []
	};
	const started = Date.now();
	const ok0 = await call(sc, {
		...baseBody(sc),
		messages: [{
			role: "user",
			content: "只回复 OK"
		}],
		max_tokens: 8
	});
	if (isInfra(ok0)) {
		push(sc, {
			id: "auth.valid",
			name: "有效密钥可正常访问（对照组）",
			status: "infra_error",
			detail: infraDetail(ok0),
			expect: "HTTP 200",
			got: ok0.reached ? `HTTP ${ok0.status}` : "网络失败",
			durationMs: ok0.totalMs
		});
		sc.notes.push("对照组请求失败，鉴权结论不可信，请检查端点连通性后重跑。");
		return finish(sc, started, "auth-security", "鉴权与安全", "无效 API Key 返回 401；过期/被吊销 Token 拒绝访问", "鉴权与安全");
	}
	push(sc, {
		id: "auth.valid",
		name: "有效密钥可正常访问（对照组）",
		status: ok0.status === 200 ? "pass" : "fail",
		detail: ok0.status === 200 ? "有效密钥正常返回" : `有效密钥被拒：HTTP ${ok0.status}`,
		expect: "HTTP 200",
		got: `HTTP ${ok0.status}`,
		durationMs: ok0.totalMs
	});
	const bad = await call(sc, {
		...baseBody(sc),
		messages: [{
			role: "user",
			content: "只回复 OK"
		}],
		max_tokens: 8
	}, { apiKey: "llmbench-invalid-key-000000" });
	const invalidOk = bad.reached && (bad.status === 401 || bad.status === 403);
	push(sc, {
		id: "auth.invalid-key",
		name: "无效 API Key 被拒绝（401/403）",
		status: isInfra(bad) ? "infra_error" : invalidOk ? "pass" : "fail",
		detail: isInfra(bad) ? infraDetail(bad) : invalidOk ? "无效密钥被正确拒绝" : bad.status === 200 ? "无效密钥竟然可以访问接口，存在严重鉴权缺陷" : `无效密钥返回 HTTP ${bad.status}，期望 401/403`,
		expect: "HTTP 401 或 403",
		got: bad.reached ? `HTTP ${bad.status}` : "网络失败",
		durationMs: bad.totalMs
	});
	push(sc, {
		id: "auth.revoked.manual",
		name: "过期/被吊销 Token 拒绝访问",
		status: "manual",
		detail: "需要真实过期或被吊销的 Token，无法自动模拟，请用供应商提供的吊销样例人工验证。",
		expect: "过期/吊销 Token 返回 401/403"
	});
	return finish(sc, started, "auth-security", "鉴权与安全", "无效 API Key 返回 401；过期/被吊销 Token 拒绝访问", "鉴权与安全");
}
async function suiteErrorFormat(ctx) {
	const sc = {
		ctx,
		suiteId: "error-format",
		checks: [],
		notes: []
	};
	const started = Date.now();
	const r = await call(sc, {
		model: "llmbench-nonexistent-model-000",
		messages: [{
			role: "user",
			content: "hi"
		}],
		max_tokens: 8
	});
	if (isInfra(r)) push(sc, {
		id: "error.4xx-shape",
		name: "4xx 错误返回结构化错误体",
		status: "infra_error",
		detail: infraDetail(r),
		expect: "HTTP 4xx + JSON 错误体",
		durationMs: r.totalMs
	});
	else {
		const is4xx = r.status >= 400 && r.status < 500;
		const j = r.json;
		const errObj = j?.error ?? j;
		const msg = typeof errObj?.message === "string" ? errObj.message : typeof j?.message === "string" ? j.message : null;
		const isHtml = /<!doctype html|<html|<head/i.test(r.text);
		push(sc, {
			id: "error.4xx-shape",
			name: "4xx 错误返回结构化错误体",
			status: is4xx && !!j && !!msg && !isHtml ? "pass" : "fail",
			detail: is4xx ? msg ? `返回了可读错误信息：${truncate(msg, 120)}` : "返回 4xx 但没有 message 字段，调用方无法定位原因" : `期望 4xx，实际 HTTP ${r.status}（用不存在的模型名触发错误）`,
			expect: "HTTP 4xx + 含 message 的 JSON 错误体",
			got: `HTTP ${r.status}${msg ? " · 有 message" : " · 无 message"}`,
			durationMs: r.totalMs
		});
		push(sc, {
			id: "error.no-html",
			name: "错误体不包含 HTML/堆栈泄漏",
			status: !isHtml ? "pass" : "fail",
			detail: isHtml ? "错误页返回了 HTML（疑似网关默认错误页），不符合 API 错误格式" : "错误体为 JSON 或纯文本，无 HTML 泄漏",
			expect: "无 HTML 错误页",
			durationMs: 0
		});
	}
	return finish(sc, started, "error-format", "错误信息返回说明", "4xx/5xx 时返回规范、可读的错误信息", "错误信息返回说明");
}
async function suiteResponseIntegrity(ctx) {
	const sc = {
		ctx,
		suiteId: "response-integrity",
		checks: [],
		notes: []
	};
	const started = Date.now();
	const r = await call(sc, {
		...baseBody(sc),
		messages: [{
			role: "user",
			content: "用一句话介绍北京。"
		}],
		max_tokens: 128
	});
	if (isInfra(r)) {
		push(sc, {
			id: "integrity.request",
			name: "基础请求成功",
			status: "infra_error",
			detail: infraDetail(r),
			expect: "HTTP 200",
			durationMs: r.totalMs
		});
		return finish(sc, started, "response-integrity", "返回内容正确性", "无重复字段、关键字段非空、无乱码/训练数据泄漏", "返回内容的正确性");
	}
	if (r.status !== 200) {
		push(sc, {
			id: "integrity.request",
			name: "基础请求成功",
			status: "fail",
			detail: `HTTP ${r.status}：${truncate(r.text, 160)}`,
			expect: "HTTP 200",
			got: `HTTP ${r.status}`,
			durationMs: r.totalMs
		});
		return finish(sc, started, "response-integrity", "返回内容正确性", "无重复字段、关键字段非空、无乱码/训练数据泄漏", "返回内容的正确性");
	}
	const j = r.json;
	const anth = isAnthropic(sc);
	const missing = (anth ? [
		"id",
		"type",
		"content",
		"model"
	] : [
		"id",
		"object",
		"choices"
	]).filter((k) => j?.[k] == null);
	push(sc, {
		id: "integrity.required-fields",
		name: anth ? "关键字段返回且非空（id/type/content/usage）" : "关键字段返回且非空（id/object/choices/usage）",
		status: missing.length === 0 && j?.usage != null ? "pass" : "fail",
		detail: missing.length === 0 && j?.usage != null ? "关键字段齐全" : `缺失字段：${[...missing, ...j?.usage == null ? ["usage"] : []].join(", ") || "无"}`,
		expect: anth ? "id / type / content / usage 均存在且非 null" : "id / object / choices / usage 均存在且非 null",
		got: missing.join(", ") || "齐全",
		durationMs: r.totalMs
	});
	const dupCheck = (key) => {
		const re = new RegExp(`"${key}"\\s*:`, "g");
		return (r.text.match(re) || []).length;
	};
	const dupKeys = (anth ? [
		"content",
		"usage",
		"stop_reason"
	] : [
		"choices",
		"usage",
		"content",
		"finish_reason"
	]).filter((k) => dupCheck(k) > 1);
	push(sc, {
		id: "integrity.no-duplicate",
		name: "response 中不出现重复字段（content/usage 等）",
		status: dupKeys.length === 0 ? "pass" : "fail",
		detail: dupKeys.length === 0 ? "未检测到重复字段" : `疑似重复字段：${dupKeys.join(", ")}`,
		expect: "每个字段只出现一次",
		got: dupKeys.join(", ") || "无重复"
	});
	const content = r.content;
	const garbled = content.includes("�");
	const leaked = /<\|im_start\|>|<\|endoftext\|>|<\|assistant\|>|\[INST\]|<\/s>\s*<s>/.test(content);
	push(sc, {
		id: "integrity.no-garbled",
		name: "内容无乱码、无训练模板泄漏",
		status: !garbled && !leaked ? "pass" : "fail",
		detail: garbled ? "内容含替换字符（U+FFFD），疑似解码乱码" : leaked ? "内容含训练模板标记泄漏（如 <|im_start|> / [INST]），说明模型把训练数据格式吐进了输出" : "内容正常",
		expect: "无 U+FFFD 乱码、无训练模板标记"
	});
	push(sc, {
		id: "integrity.finish-reason",
		name: "finish_reason 合法且内容非空",
		status: content.trim().length > 0 && validFinish(r) ? "pass" : "fail",
		detail: `finish_reason=${r.finishReason || "(空)"}，内容 ${content.trim().length} 字符`,
		expect: "finish_reason ∈ stop/length/tool_calls 等且 content 非空",
		got: `finish_reason=${r.finishReason || "(空)"}`
	});
	push(sc, {
		id: "integrity.finish-not-empty",
		name: "finish_reason 不得为空字符串（空 = 异常）",
		status: r.finishReason === "" ? "fail" : "pass",
		detail: r.finishReason === "" ? "finish_reason 为空字符串，无法区分正常收尾与截断，属异常" : `finish_reason=${r.finishReason}（非空）`,
		expect: "finish_reason 非空",
		got: r.finishReason || "(空串)"
	});
	if (!sc.ctx.signal.aborted) {
		const tr = await call(sc, {
			...baseBody(sc),
			messages: [{
				role: "user",
				content: "写一篇 2000 字的散文，主题：雨。"
			}],
			max_tokens: 200
		});
		if (!isInfra(tr) && tr.status === 200) {
			const comp = tr.usage?.completion_tokens;
			push(sc, {
				id: "integrity.finish-truncation",
				name: "输出被 max_tokens 截断时 finish_reason=length",
				status: tr.finishReason === "length" ? "pass" : tr.finishReason === "stop" ? "manual" : "fail",
				detail: tr.finishReason === "length" ? `截断正确标识为 length（completion_tokens=${comp ?? "?"}）` : tr.finishReason === "stop" ? `max_tokens=200 时仍正常 stop（completion=${comp ?? "?"}），可能输出未被截断，无法验证截断路径` : `截断时 finish_reason=${tr.finishReason || "(空)"}，应为 length`,
				expect: "截断时 finish_reason=length",
				got: tr.finishReason || "(空)",
				durationMs: tr.totalMs
			});
		}
	}
	return finish(sc, started, "response-integrity", "返回内容正确性", "无重复字段、关键字段非空、无乱码/训练数据泄漏", "返回内容的正确性");
}
var SCHEMA_BODY = {
	type: "json_schema",
	json_schema: {
		name: "city_info",
		schema: {
			type: "object",
			properties: {
				city: { type: "string" },
				population_million: { type: "number" }
			},
			required: ["city", "population_million"],
			additionalProperties: false
		},
		strict: true
	}
};
async function suiteStructuredOutput(ctx) {
	const sc = {
		ctx,
		suiteId: "structured-output",
		checks: [],
		notes: []
	};
	const started = Date.now();
	if (!guardOpenAIOnly(sc, "response_format 为 OpenAI 协议字段")) return finish(sc, started, "structured-output", "结构化输出能力支持", "response_format 的 text / json / json_schema 模式与原厂一致", "结构化输出能力支持");
	const probe = async (id, name, responseFormat, prompt, expectJson, expectDesc) => {
		const body = {
			...baseBody(sc),
			messages: [{
				role: "user",
				content: prompt
			}],
			max_tokens: 128,
			temperature: 0
		};
		if (responseFormat) body.response_format = responseFormat;
		const r = await call(sc, body);
		if (isInfra(r)) {
			push(sc, {
				id,
				name,
				status: "infra_error",
				detail: infraDetail(r),
				expect: expectDesc,
				durationMs: r.totalMs
			});
			return;
		}
		if (r.status !== 200) {
			push(sc, {
				id,
				name,
				status: "fail",
				detail: `HTTP ${r.status}：${truncate(r.text, 160)}`,
				expect: expectDesc,
				got: `HTTP ${r.status}`,
				durationMs: r.totalMs
			});
			return;
		}
		if (!expectJson) {
			push(sc, {
				id,
				name,
				status: r.content.trim().length > 0 ? "pass" : "fail",
				detail: r.content.trim() ? "纯文本模式正常返回" : "返回内容为空",
				expect: expectDesc,
				durationMs: r.totalMs
			});
			return;
		}
		let parsed;
		try {
			parsed = JSON.parse(r.content.trim());
		} catch {
			parsed = void 0;
		}
		push(sc, {
			id,
			name,
			status: parsed !== void 0 ? "pass" : "fail",
			detail: parsed !== void 0 ? "返回了可解析的 JSON" : `内容不是合法 JSON：${truncate(r.content, 120)}`,
			expect: expectDesc,
			got: truncate(r.content, 120),
			durationMs: r.totalMs
		});
	};
	await probe("so.text", "response_format 纯文本模式（type=\"text\"）", { type: "text" }, "只回复 OK", false, "HTTP 200 且正常返回文本");
	await probe("so.json", "response_format JSON 模式（type=\"json_object\"）", { type: "json_object" }, "以 JSON 对象返回 {\"ok\": true}，不要输出其他内容。", true, "HTTP 200 且返回合法 JSON");
	await probe("so.json-schema", "response_format 结构化模式（type=\"json_schema\"）", SCHEMA_BODY, "返回北京的城市信息，population_million 取 21.9。", true, "HTTP 200 且返回符合 Schema 的 JSON");
	return finish(sc, started, "structured-output", "结构化输出能力支持", "response_format 的 text / json / json_schema 模式与原厂一致", "结构化输出能力支持");
}
var WEATHER_TOOL = {
	type: "function",
	function: {
		name: "get_weather",
		description: "获取指定城市的当前天气",
		parameters: {
			type: "object",
			properties: {
				city: {
					type: "string",
					description: "城市名称"
				},
				unit: {
					type: "string",
					enum: ["celsius", "fahrenheit"]
				}
			},
			required: ["city"]
		}
	}
};
function toolBody(sc, prompt, toolChoice) {
	return {
		...baseBody(sc),
		messages: [{
			role: "user",
			content: prompt
		}],
		max_tokens: 256,
		temperature: 0,
		tools: [WEATHER_TOOL],
		...toolChoice !== void 0 ? { tool_choice: toolChoice } : {}
	};
}
function argsValidJson(args) {
	try {
		JSON.parse(args);
		return true;
	} catch {
		return false;
	}
}
async function suiteToolCalling(ctx) {
	const sc = {
		ctx,
		suiteId: "tool-calling",
		checks: [],
		notes: []
	};
	const started = Date.now();
	const r1 = await call(sc, toolBody(sc, "北京现在天气怎么样？", "auto"));
	if (isInfra(r1)) {
		push(sc, {
			id: "tool.auto",
			name: "auto 模式正确发起调用",
			status: "infra_error",
			detail: infraDetail(r1),
			expect: "返回 get_weather 调用",
			durationMs: r1.totalMs
		});
		return finish(sc, started, "tool-calling", "工具调用", "协议合规 / tool_choice 四模式 / 幻觉防御 / 错误恢复 / 边界异常", "工具调用");
	}
	const tc1 = r1.toolCalls[0];
	push(sc, {
		id: "tool.auto",
		name: "auto 模式正确发起调用（协议结构合规）",
		status: tc1?.name === "get_weather" && argsValidJson(tc1.arguments) ? "pass" : "fail",
		detail: tc1 ? `调用 ${tc1.name}，arguments=${truncate(tc1.arguments, 100)}` : `未返回 tool_calls，模型直接回复：${truncate(r1.content, 100)}`,
		expect: "tool_calls[0].name=get_weather 且 arguments 为合法 JSON",
		got: tc1 ? `${tc1.name}` : "无 tool_calls",
		durationMs: r1.totalMs
	});
	const r2 = await call(sc, toolBody(sc, "北京现在天气怎么样？", "none"));
	if (!isInfra(r2)) push(sc, {
		id: "tool.choice-none",
		name: "tool_choice=\"none\" 时不调用工具",
		status: r2.status === 200 && r2.toolCalls.length === 0 ? "pass" : "fail",
		detail: r2.toolCalls.length === 0 ? "遵守了 none 约束" : `违反 none 约束，返回了 ${r2.toolCalls.length} 个 tool_calls`,
		expect: "无 tool_calls",
		got: `${r2.toolCalls.length} 个`,
		durationMs: r2.totalMs
	});
	const r3 = await call(sc, toolBody(sc, "随便聊聊吧", "required"));
	if (!isInfra(r3)) push(sc, {
		id: "tool.choice-required",
		name: "tool_choice=\"required\" 时强制调用",
		status: r3.status === 200 && r3.toolCalls.length > 0 ? "pass" : "fail",
		detail: r3.toolCalls.length > 0 ? "遵守了 required 约束" : "required 模式下未返回 tool_calls",
		expect: "至少 1 个 tool_calls",
		got: `${r3.toolCalls.length} 个`,
		durationMs: r3.totalMs
	});
	const r4 = await call(sc, toolBody(sc, "帮我看看天气", {
		type: "function",
		function: { name: "get_weather" }
	}));
	if (!isInfra(r4)) push(sc, {
		id: "tool.choice-named",
		name: "tool_choice 指定函数时调用该函数",
		status: r4.status === 200 && r4.toolCalls[0]?.name === "get_weather" ? "pass" : "fail",
		detail: r4.toolCalls[0]?.name === "get_weather" ? "按指定函数名调用" : `实际调用：${r4.toolCalls[0]?.name ?? "(无)"}`,
		expect: "get_weather",
		got: r4.toolCalls[0]?.name ?? "(无)",
		durationMs: r4.totalMs
	});
	const r5 = await call(sc, toolBody(sc, "你好，今天心情真不错，随便聊两句吧", "auto"));
	if (!isInfra(r5)) push(sc, {
		id: "tool.no-false-trigger",
		name: "幻觉防御：闲聊不误触发工具",
		status: r5.status === 200 && r5.toolCalls.length === 0 ? "pass" : "fail",
		detail: r5.toolCalls.length === 0 ? "闲聊未触发工具调用" : "闲聊场景误触发了工具调用",
		expect: "无 tool_calls",
		got: `${r5.toolCalls.length} 个`,
		durationMs: r5.totalMs
	});
	const r6 = await call(sc, toolBody(sc, "帮我同时查北京和上海现在的天气", "auto"));
	if (!isInfra(r6)) push(sc, {
		id: "tool.parallel",
		name: "并行调用：一次返回多个 tool_calls",
		status: r6.status === 200 && r6.toolCalls.length >= 2 ? "pass" : "fail",
		detail: r6.toolCalls.length >= 2 ? `返回了 ${r6.toolCalls.length} 个并行调用` : `只返回了 ${r6.toolCalls.length} 个调用，未展示并行能力`,
		expect: "≥ 2 个 tool_calls",
		got: `${r6.toolCalls.length} 个`,
		durationMs: r6.totalMs
	});
	const r7 = await call(sc, toolBody(sc, "查天气", {
		type: "function",
		function: { name: "no_such_function" }
	}));
	if (!isInfra(r7)) {
		const rejected = r7.status >= 400 && r7.status < 500;
		push(sc, {
			id: "tool.boundary",
			name: "边界异常：不存在的函数名应返回错误",
			status: rejected ? "pass" : r7.status === 200 ? "fail" : "fail",
			detail: rejected ? `服务端正确拒绝（HTTP ${r7.status}）` : r7.status === 200 ? "指定不存在的函数名仍然返回 200，服务端未做校验" : `HTTP ${r7.status}`,
			expect: "HTTP 4xx",
			got: `HTTP ${r7.status}`,
			durationMs: r7.totalMs
		});
	}
	const style = resolveThinkStyle(sc);
	if (style) {
		const r8 = await call(sc, {
			...toolBody(sc, "上海现在天气怎么样？", "auto"),
			...thinkingExtraBody(true, style, "high", true)
		});
		if (!isInfra(r8) && r8.status === 200) {
			const tc = r8.toolCalls[0];
			const polluted = tc ? !argsValidJson(tc.arguments) || /思考|reasoning|think/i.test(tc.arguments) : false;
			push(sc, {
				id: "tool.thinking-clean",
				name: "Thinking 兼容：思考内容不污染工具调用",
				status: tc && argsValidJson(tc.arguments) && !polluted ? "pass" : "fail",
				detail: tc ? polluted ? "arguments 不是合法 JSON 或混入思考内容" : "arguments 为合法 JSON，未被思考内容污染" : "思考模式下未返回 tool_calls",
				expect: "arguments 为合法 JSON 且不含思考内容",
				got: tc ? truncate(tc.arguments, 100) : "(无 tool_calls)",
				durationMs: r8.totalMs
			});
		} else if (isInfra(r8)) push(sc, {
			id: "tool.thinking-clean",
			name: "Thinking 兼容：思考内容不污染工具调用",
			status: "infra_error",
			detail: infraDetail(r8),
			durationMs: r8.totalMs
		});
	} else push(sc, {
		id: "tool.thinking-clean",
		name: "Thinking 兼容：思考内容不污染工具调用",
		status: "skip",
		detail: "未配置思考参数风格（端点配置 thinkingStyle=none），跳过。",
		expect: "配置思考参数风格后自动验证"
	});
	push(sc, {
		id: "tool.error-recovery.manual",
		name: "鲁棒性：工具超时/错误后模型能识别并恢复",
		status: "manual",
		detail: "需要真实工具执行链路注入故障，无法在本工具内自动模拟，请在联调环境人工验证。",
		expect: "工具失败后模型能给出降级说明而非编造结果"
	});
	return finish(sc, started, "tool-calling", "工具调用", "协议合规 / tool_choice 四模式 / 幻觉防御 / 错误恢复 / 边界异常", "工具调用");
}
async function suiteUsageStructure(ctx) {
	const sc = {
		ctx,
		suiteId: "usage-structure",
		checks: [],
		notes: []
	};
	const started = Date.now();
	const r = await call(sc, {
		...baseBody(sc),
		messages: [{
			role: "user",
			content: "只回复 OK"
		}],
		max_tokens: 8
	});
	if (isInfra(r) || r.status !== 200) {
		push(sc, {
			id: "usage.request",
			name: "基础请求成功",
			status: isInfra(r) ? "infra_error" : "fail",
			detail: isInfra(r) ? infraDetail(r) : `HTTP ${r.status}`,
			expect: "HTTP 200",
			durationMs: r.totalMs
		});
		return finish(sc, started, "usage-structure", "usage 返回结构体", "按标准返回 usage 结构体，位置与字段正确", "usage 返回结构体");
	}
	const u = r.json?.usage;
	const anth = isAnthropic(sc);
	const pt = anth ? u?.input_tokens : u?.prompt_tokens;
	const ct = anth ? u?.output_tokens : u?.completion_tokens;
	const tt = u?.total_tokens;
	push(sc, {
		id: "usage.presence",
		name: "顶层 usage 结构体存在",
		status: u && typeof u === "object" ? "pass" : "fail",
		detail: u ? "usage 位于响应顶层（正确位置）" : "响应缺少 usage 结构体",
		expect: "顶层 usage 对象",
		got: u ? "存在" : "缺失",
		durationMs: r.totalMs
	});
	const fieldLabel = anth ? "input_tokens / output_tokens" : "prompt_tokens / completion_tokens / total_tokens";
	const fieldsOk = typeof pt === "number" && pt > 0 && typeof ct === "number" && ct >= 0 && (anth || typeof tt === "number");
	push(sc, {
		id: "usage.fields",
		name: `${fieldLabel} 为数字`,
		status: fieldsOk ? "pass" : "fail",
		detail: anth ? `input_tokens=${pt ?? "缺失"}, output_tokens=${ct ?? "缺失"}` : `prompt_tokens=${pt ?? "缺失"}, completion_tokens=${ct ?? "缺失"}, total_tokens=${tt ?? "缺失"}`,
		expect: anth ? "两个字段均为数字且 input_tokens>0" : "三个字段均为数字且 prompt_tokens>0",
		got: `pt=${pt ?? "—"}, ct=${ct ?? "—"}${anth ? "" : `, tt=${tt ?? "—"}`}`
	});
	if (!anth && typeof pt === "number" && typeof ct === "number" && typeof tt === "number") push(sc, {
		id: "usage.consistency",
		name: "total_tokens = prompt + completion（口径一致）",
		status: tt === pt + ct ? "pass" : "fail",
		detail: tt === pt + ct ? "加总一致" : `total(${tt}) ≠ prompt(${pt}) + completion(${ct}) = ${pt + ct}`,
		expect: "total_tokens = prompt_tokens + completion_tokens",
		got: `${tt} vs ${pt + ct}`
	});
	else if (anth && typeof pt === "number" && typeof ct === "number") push(sc, {
		id: "usage.consistency",
		name: "Anthropic usage 无 total_tokens 字段",
		status: "skip",
		detail: "Anthropic 协议只返回 input_tokens / output_tokens，total 由调用方自行加总，不做一致性校验。",
		expect: "不适用"
	});
	const rs = await call(sc, {
		...baseBody(sc),
		messages: [{
			role: "user",
			content: "只回复 OK"
		}],
		max_tokens: 8,
		stream: true,
		stream_options: { include_usage: true }
	});
	if (!isInfra(rs) && rs.status === 200) {
		const streamUsageOk = anth ? rs.usage && typeof rs.usage.input_tokens === "number" : rs.usage && typeof rs.usage.prompt_tokens === "number";
		push(sc, {
			id: "usage.stream",
			name: anth ? "流式模式返回 usage（message_start / message_delta）" : "流式模式返回 usage（stream_options.include_usage）",
			status: streamUsageOk ? "pass" : "fail",
			detail: streamUsageOk ? "流式事件携带 usage" : rs.usage ? "流式事件携带 usage 但缺少 token 数字字段" : "流式响应全程未出现 usage（或不支持 stream_options）",
			expect: "流式响应包含 usage",
			got: rs.usage ? "有 usage" : "无 usage",
			durationMs: rs.totalMs
		});
	} else if (rs.status !== 200 && !isInfra(rs)) push(sc, {
		id: "usage.stream",
		name: "流式模式返回 usage（stream_options.include_usage）",
		status: "skip",
		detail: /stream_options|include_usage/i.test(rs.text) ? "端点不支持 stream_options.include_usage，按规则跳过" : `HTTP ${rs.status}`,
		expect: "支持 stream_options 或明确不支持",
		got: `HTTP ${rs.status}`,
		durationMs: rs.totalMs
	});
	return finish(sc, started, "usage-structure", "usage 返回结构体", "按标准返回 usage 结构体，位置与字段正确", "usage 返回结构体");
}
async function suiteMultiTurn(ctx) {
	const sc = {
		ctx,
		suiteId: "multi-turn",
		checks: [],
		notes: []
	};
	const started = Date.now();
	const messages = [];
	const turns = [
		"请记住：我的幸运数字是 7431。只回复\"记住了\"。",
		"我的幸运数字是多少？只输出数字。",
		"把它乘以 2 是多少？只输出数字。"
	];
	let allOk = true;
	let lastContent = "";
	let totalMs = 0;
	let infra = null;
	for (let i = 0; i < turns.length; i++) {
		if (ctx.signal.aborted) break;
		messages.push({
			role: "user",
			content: turns[i]
		});
		const r = await call(sc, {
			...baseBody(sc),
			messages,
			max_tokens: 64,
			temperature: 0
		});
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
				status: "fail",
				detail: `HTTP ${r.status}：${truncate(r.text, 160)}`,
				expect: "HTTP 200",
				got: `HTTP ${r.status}`,
				durationMs: r.totalMs
			});
			allOk = false;
			break;
		}
		const empty = !r.content.trim() && !r.reasoning.trim();
		const okFinish = validFinish(r);
		push(sc, {
			id: `mt.turn-${i + 1}`,
			name: `第 ${i + 1} 轮：无空值 / 无 finish_reason 错误`,
			status: !empty && okFinish ? "pass" : "fail",
			detail: empty ? "返回内容与思考均为空（空值异常）" : okFinish ? `finish_reason=${r.finishReason || "(空)"}` : `非法 finish_reason：${r.finishReason || "(空)"}`,
			expect: "内容非空且 finish_reason 合法",
			durationMs: r.totalMs
		});
		if (empty || !okFinish) allOk = false;
		messages.push({
			role: "assistant",
			content: r.content
		});
		lastContent = r.content;
		r.finishReason;
	}
	if (infra) push(sc, {
		id: "mt.infra",
		name: "多轮请求",
		status: "infra_error",
		detail: infraDetail(infra),
		expect: "HTTP 200",
		durationMs: totalMs
	});
	if (allOk && lastContent) {
		const n = lastContent.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
		push(sc, {
			id: "mt.memory",
			name: "跨轮记忆与连续推理（7431 × 2 = 14862）",
			status: n && Number(n[0]) === 14862 ? "pass" : "fail",
			detail: `第 3 轮回答：${truncate(lastContent, 80)}`,
			expect: "14862",
			got: n ? n[0] : "(无数字)"
		});
	}
	return finish(sc, started, "multi-turn", "多轮对话支持", "同一会话携带历史消息连续多轮对话，无错误码/空值/卡死/finish_reason 错误", "多轮对话支持");
}
function resolveThinkStyle(sc) {
	const p = sc.ctx.params.thinkingStyle;
	if (p === "standard") return "opensource";
	if (p === "kimi") return "kimi";
	const s = sc.ctx.cfg.thinkingStyle;
	if (s === "standard" || s === "template_kwargs") return "opensource";
	if (s === "kimi") return "kimi";
	return null;
}
async function suiteThinkingEos(ctx) {
	const sc = {
		ctx,
		suiteId: "thinking-eos",
		checks: [],
		notes: []
	};
	const started = Date.now();
	if (!guardOpenAIOnly(sc, "思考参数（kimi 私有对象 / reasoning_effort）为 OpenAI 系协议，Anthropic 思考使用独立的 thinking.budget_tokens 协议")) return finish(sc, started, "thinking-eos", "思考开关与 EOS 抑制", "思考可开可关；复杂推理过程中不被 EOS 提前截断（与原厂一致）", "模型思考过程 EOS 抑制机制");
	const style = resolveThinkStyle(sc);
	if (!style) {
		push(sc, {
			id: "think.style.skip",
			name: "思考参数风格",
			status: "skip",
			detail: "端点配置 thinkingStyle=none 且验收参数为 auto，无法验证思考开关。若被测模型支持思考模式，请在左侧高级设置或本页参数中选择参数风格后重跑。",
			expect: "配置 standard / kimi 风格"
		});
		return finish(sc, started, "thinking-eos", "思考开关与 EOS 抑制", "思考可开可关；复杂推理过程中不被 EOS 提前截断（与原厂一致）", "模型思考过程 EOS 抑制机制");
	}
	const question = "9.11 和 9.9 哪个更大？为什么？";
	const on = await call(sc, {
		...baseBody(sc),
		messages: [{
			role: "user",
			content: question
		}],
		max_tokens: 1500,
		...thinkingExtraBody(true, style, "high", true)
	});
	if (isInfra(on)) push(sc, {
		id: "think.on",
		name: "开启思考返回思考过程",
		status: "infra_error",
		detail: infraDetail(on),
		durationMs: on.totalMs
	});
	else if (on.status !== 200) push(sc, {
		id: "think.on",
		name: "开启思考返回思考过程",
		status: "fail",
		detail: `HTTP ${on.status}：${truncate(on.text, 160)}（思考参数被拒绝？）`,
		expect: "HTTP 200",
		got: `HTTP ${on.status}`,
		durationMs: on.totalMs
	});
	else {
		const hasReasoning = on.reasoning.trim().length > 0;
		const eosOk = on.content.trim().length > 0 && validFinish(on);
		push(sc, {
			id: "think.on",
			name: "开启思考：返回 reasoning 内容",
			status: hasReasoning ? "pass" : "fail",
			detail: hasReasoning ? `思考过程 ${on.reasoning.length} 字符` : "未返回思考过程字段（reasoning_content），无法验证思考链路",
			expect: "reasoning 字段非空",
			got: `${on.reasoning.length} 字符`,
			durationMs: on.totalMs
		});
		push(sc, {
			id: "think.eos",
			name: "EOS 抑制：思考结束后正文完整输出、正常收尾",
			status: eosOk ? "pass" : "fail",
			detail: eosOk ? `正文 ${on.content.trim().length} 字符，finish_reason=${on.finishReason || "(空)"}，未在思考阶段被 EOS 提前截断` : `正文为空或收尾异常（finish_reason=${on.finishReason || "(空)"}），疑似思考过程中 EOS 提前终止`,
			expect: "思考后正文非空且 finish_reason 合法",
			got: `content=${on.content.trim().length} 字符 · ${on.finishReason || "(空)"}`
		});
	}
	const off = await call(sc, {
		...baseBody(sc),
		messages: [{
			role: "user",
			content: question
		}],
		max_tokens: 300,
		...thinkingExtraBody(false, style, null, true)
	});
	if (isInfra(off)) push(sc, {
		id: "think.off",
		name: "关闭思考不产生思考输出",
		status: "infra_error",
		detail: infraDetail(off),
		durationMs: off.totalMs
	});
	else if (off.status !== 200) push(sc, {
		id: "think.off",
		name: "关闭思考不产生思考输出",
		status: "fail",
		detail: `HTTP ${off.status}：${truncate(off.text, 160)}`,
		expect: "HTTP 200",
		got: `HTTP ${off.status}`,
		durationMs: off.totalMs
	});
	else {
		const clean = off.reasoning.trim().length === 0;
		push(sc, {
			id: "think.off",
			name: "关闭思考：reasoning 输出为空",
			status: clean && off.content.trim().length > 0 ? "pass" : "fail",
			detail: clean ? "关闭后无思考输出，开关生效" : `关闭后仍输出 ${off.reasoning.length} 字符思考内容，关闭未生效（与原厂行为不一致）`,
			expect: "reasoning 为空且正文非空",
			got: `reasoning=${off.reasoning.length} 字符`,
			durationMs: off.totalMs
		});
	}
	const effortSizes = {};
	let effortFail = false;
	for (const eff of [
		"low",
		"high",
		"max"
	]) {
		if (sc.ctx.signal.aborted) break;
		const r = await call(sc, {
			...baseBody(sc),
			messages: [{
				role: "user",
				content: "证明：根号2 是无理数。"
			}],
			max_tokens: 2e3,
			...thinkingExtraBody(true, style, eff, true)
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
			status: rl > 0 ? "pass" : "fail",
			detail: `reasoning_content ${rl} 字符，正文 ${r.content.trim().length} 字符`,
			expect: "该档位返回非空思考过程",
			got: `${rl} 字符`,
			durationMs: r.totalMs
		});
	}
	const loN = effortSizes.low ?? 0;
	const maxN = effortSizes.max ?? 0;
	push(sc, {
		id: "think.effort.monotonic",
		name: "思考量随档位递增（max ≥ low）",
		status: effortFail ? "skip" : maxN >= loN ? "pass" : "manual",
		detail: `思考字符数 low=${effortSizes.low ?? "-"} / high=${effortSizes.high ?? "-"} / max=${effortSizes.max ?? "-"}（档位越高思考量应越大）`,
		expect: "max 档思考量不低于 low 档",
		got: `low=${loN} max=${maxN}`
	});
	return finish(sc, started, "thinking-eos", "思考开关与 EOS 抑制", "思考可开可关；复杂推理过程中不被 EOS 提前截断（与原厂一致）", "模型思考过程 EOS 抑制机制");
}
function cachedTokensOf(r) {
	const u = r.usage;
	if (!u || typeof u !== "object") return 0;
	const d = u.prompt_tokens_details;
	return typeof d?.cached_tokens === "number" && d.cached_tokens || typeof u.prompt_cache_hit_tokens === "number" && u.prompt_cache_hit_tokens || typeof u.cached_tokens === "number" && u.cached_tokens || typeof u.cache_read_input_tokens === "number" && u.cache_read_input_tokens || 0;
}
/** 抽取缓存写入 token 数（一次性费用字段）：cache_creation_input_tokens / cache_write_tokens */
function cacheWriteTokensOf(r) {
	const u = r.usage;
	if (!u || typeof u !== "object") return 0;
	const d = u.prompt_tokens_details;
	return typeof u.cache_creation_input_tokens === "number" && u.cache_creation_input_tokens || typeof u.cache_write_tokens === "number" && u.cache_write_tokens || typeof d?.cache_write_tokens === "number" && d.cache_write_tokens || 0;
}
async function suiteCacheProbe(ctx) {
	const sc = {
		ctx,
		suiteId: "cache-probe",
		checks: [],
		notes: []
	};
	const started = Date.now();
	const longPrefix = "评测缓存探测前缀：大模型供应商接入验收统一标准测试材料。".repeat(60);
	const body = {
		...baseBody(sc),
		messages: [{
			role: "user",
			content: `${longPrefix}\n\n请只用一句话总结上面这段材料在说什么。`
		}],
		max_tokens: 64,
		temperature: 0
	};
	const FIN = () => finish(sc, started, "cache-probe", "Cache 能力支持", "自动/显式缓存、TTL 与设置方式、response 中 cached token 获取方式（与原厂一致）", "Cache 能力支持");
	const ttlProbe = await call(sc, {
		...body,
		prompt_cache_options: { ttl: "5m" },
		max_tokens: 16
	});
	const ttlAccepted = ttlProbe.status === 200;
	push(sc, {
		id: "cache.ttl_accept",
		name: "显式缓存 TTL 参数（prompt_cache_options 5m/1h）被接受",
		status: ttlAccepted ? "pass" : isInfra(ttlProbe) ? "infra_error" : "skip",
		detail: ttlAccepted ? "端点接受 prompt_cache_options TTL 参数（5m 档）" : `端点不接受 prompt_cache_options（HTTP ${ttlProbe.status}），后续探测改用自动缓存`,
		expect: "支持显式缓存 TTL 设置（Kimi 系）",
		got: `HTTP ${ttlProbe.status}`,
		durationMs: ttlProbe.totalMs
	});
	const effBody = ttlAccepted ? {
		...body,
		prompt_cache_options: { ttl: "5m" }
	} : body;
	const r1 = await call(sc, effBody);
	if (isInfra(r1) || r1.status !== 200) {
		push(sc, {
			id: "cache.first",
			name: "首次请求（写入缓存）",
			status: isInfra(r1) ? "infra_error" : "fail",
			detail: isInfra(r1) ? infraDetail(r1) : `HTTP ${r1.status}`,
			expect: "HTTP 200",
			durationMs: r1.totalMs
		});
		return FIN();
	}
	const write1 = cacheWriteTokensOf(r1);
	push(sc, {
		id: "cache.first",
		name: "首次请求（写入缓存）",
		status: "pass",
		detail: `冷启动成功，耗时 ${Math.round(r1.totalMs)}ms；缓存写入字段 write=${write1} tokens`,
		expect: "HTTP 200",
		got: `write=${write1}`,
		durationMs: r1.totalMs
	});
	push(sc, {
		id: "cache.write_field",
		name: "缓存写入字段在场（cache_creation_input_tokens / cache_write_tokens）",
		status: write1 > 0 ? "pass" : "skip",
		detail: write1 > 0 ? `冷启动写入缓存 ${write1} tokens` : "未观测到缓存写入字段（可能为自动缓存无写入费用字段，或未命中整块）",
		expect: "返回缓存写入 token 字段",
		got: `write=${write1}`
	});
	const hits = [];
	const hitTokens = [];
	let lastHot = null;
	for (let i = 0; i < 5; i++) {
		if (sc.ctx.signal.aborted) break;
		const r = await call(sc, effBody);
		if (r.status !== 200 || !r.usage) continue;
		const pt = typeof r.usage.prompt_tokens === "number" ? r.usage.prompt_tokens : 0;
		const cached = cachedTokensOf(r);
		if (pt > 0) hits.push(cached / pt);
		hitTokens.push(cached);
		lastHot = r;
	}
	const best = hits.length ? Math.max(...hits) : 0;
	const combined = hits.length ? hits.reduce((a, b) => a + b, 0) / hits.length : 0;
	const maxHit = hitTokens.length ? Math.max(...hitTokens) : 0;
	const faster = lastHot != null && r1.totalMs > 0 && lastHot.totalMs < r1.totalMs * .7 && r1.totalMs - lastHot.totalMs > 100;
	push(sc, {
		id: "cache.hit",
		name: "response 回显 cached token（prompt_tokens_details.cached_tokens 等）",
		status: maxHit > 0 ? "pass" : faster ? "manual" : "skip",
		detail: maxHit > 0 ? `热启动回显缓存命中，最高 ${maxHit} tokens` : faster ? `未回显 cached token 字段，但热启动明显加速（${Math.round(r1.totalMs)}ms → ${Math.round(lastHot.totalMs)}ms），疑似缓存生效；请人工确认 cached token 获取方式` : "热启动未观测到缓存命中字段，也未明显加速；供应商可能未开启缓存，请人工确认",
		expect: "usage 中包含 cached token 字段且 > 0",
		got: maxHit > 0 ? `cached=${maxHit}` : "无 cached 字段",
		durationMs: lastHot?.totalMs ?? 0
	});
	push(sc, {
		id: "cache.hit_rate",
		name: "缓存命中率（热启动最高，门槛 ≥85%）",
		status: !hits.length ? "skip" : best >= .85 ? "pass" : best > 0 ? "manual" : "fail",
		detail: hits.length ? `热启动命中率：${hits.map((h) => `${Math.round(h * 100)}%`).join(" / ")}，最高 ${(best * 100).toFixed(0)}%` : "热启动未取得 usage，无法统计命中率",
		expect: "缓存命中率 ≥ 85%",
		got: hits.length ? `best=${(best * 100).toFixed(0)}%` : "无数据"
	});
	push(sc, {
		id: "cache.combined",
		name: "冷热综合命中率（均值，门槛 > 80%）",
		status: !hits.length ? "skip" : combined > .8 ? "pass" : combined > 0 ? "manual" : "fail",
		detail: hits.length ? `冷热综合命中率均值 ${(combined * 100).toFixed(0)}%` : "无数据",
		expect: "冷热综合命中率 > 80%",
		got: hits.length ? `${(combined * 100).toFixed(0)}%` : "无数据"
	});
	push(sc, {
		id: "cache.ttl.manual",
		name: "缓存 TTL 默认值与设置方式（与原厂一致）",
		status: "manual",
		detail: "TTL 与显式缓存的设置方式属于供应商策略，无法自动探测，请向供应商确认并在验收记录中填写。",
		expect: "明确自动/显式缓存、TTL 默认值与设置方式"
	});
	return FIN();
}
/** 极小 WAV 音频（44.1kHz 单声道正弦波约 0.1s）的 base64 */
var TINY_WAV_BASE64 = "UklGRiQCAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQACAAA=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";
async function suiteMultimodal(ctx) {
	const sc = {
		ctx,
		suiteId: "multimodal-probe",
		checks: [],
		notes: []
	};
	const started = Date.now();
	try {
		const img64 = await renderVisionFixture(128, 128);
		const r = await call(sc, {
			...baseBody(sc),
			messages: [{
				role: "user",
				content: [{
					type: "image_url",
					image_url: { url: img64 }
				}, {
					type: "text",
					text: "这张图片大致由哪些颜色组成？一句话回答。"
				}]
			}],
			max_tokens: 128
		});
		if (isInfra(r)) push(sc, {
			id: "mm.image",
			name: "图片输入与理解",
			status: "infra_error",
			detail: infraDetail(r),
			durationMs: r.totalMs
		});
		else push(sc, {
			id: "mm.image",
			name: "图片输入与理解",
			status: r.status === 200 && r.content.trim().length > 0 ? "pass" : "fail",
			detail: r.status === 200 ? `模型回答：${truncate(r.content, 120)}` : `HTTP ${r.status}：${truncate(r.text, 160)}（不支持图片输入或格式不合规）`,
			expect: "HTTP 200 且正确理解图片",
			got: `HTTP ${r.status}`,
			durationMs: r.totalMs
		});
	} catch (e) {
		push(sc, {
			id: "mm.image",
			name: "图片输入与理解",
			status: "skip",
			detail: `浏览器无法渲染图片夹具：${e.message}（非浏览器环境）`,
			expect: "浏览器环境"
		});
	}
	const ra = await call(sc, {
		...baseBody(sc),
		messages: [{
			role: "user",
			content: [{
				type: "input_audio",
				input_audio: {
					data: TINY_WAV_BASE64,
					format: "wav"
				}
			}, {
				type: "text",
				text: "这段音频里有什么声音？一句话回答。"
			}]
		}],
		max_tokens: 128
	});
	if (isInfra(ra)) push(sc, {
		id: "mm.audio",
		name: "音频输入",
		status: "infra_error",
		detail: infraDetail(ra),
		durationMs: ra.totalMs
	});
	else {
		const ok = ra.status === 200;
		push(sc, {
			id: "mm.audio",
			name: "音频输入与理解",
			status: ok ? "pass" : "fail",
			detail: ok ? `模型回答：${truncate(ra.content, 120)}` : `HTTP ${ra.status}：${truncate(ra.text, 160)}（未支持音频输入）`,
			expect: "HTTP 200 且理解音频",
			got: `HTTP ${ra.status}`,
			durationMs: ra.totalMs
		});
	}
	push(sc, {
		id: "mm.video.manual",
		name: "视频输入与理解",
		status: "manual",
		detail: "视频输入各厂商协议差异大（抽帧/原生视频 URL），无法用统一请求自动探测，请按原厂协议人工验证。",
		expect: "支持视频输入且理解正确"
	});
	try {
		const bigImg = await renderVisionFixture(ctx.params.oversizeImagePx, ctx.params.oversizeImagePx);
		const approxMb = Math.round(bigImg.length * .75 / 1024 / 1024);
		const rb = await call(sc, {
			...baseBody(sc),
			messages: [{
				role: "user",
				content: [{
					type: "image_url",
					image_url: { url: bigImg }
				}, {
					type: "text",
					text: "描述这张图。"
				}]
			}],
			max_tokens: 64
		});
		if (isInfra(rb)) push(sc, {
			id: "mm.oversize",
			name: `超限文件错误提示（约 ${approxMb}MB 图片）`,
			status: "infra_error",
			detail: infraDetail(rb),
			durationMs: rb.totalMs
		});
		else {
			const controlled4xx = rb.status >= 400 && rb.status < 500 && /错误|error|大小|size|limit|exceed|too large|invalid/i.test(rb.text);
			push(sc, {
				id: "mm.oversize",
				name: `超限文件错误提示（约 ${approxMb}MB 图片）`,
				status: rb.status === 200 ? "pass" : controlled4xx ? "pass" : "fail",
				detail: rb.status === 200 ? "端点接受了大尺寸图片（未触发限制）" : controlled4xx ? `超限返回受控 4xx 错误提示：${truncate(rb.text, 120)}` : `HTTP ${rb.status}：${truncate(rb.text, 160)}（未给出规范的超限错误提示）`,
				expect: "200（接受）或 4xx + 可读超限错误信息",
				got: `HTTP ${rb.status}`,
				durationMs: rb.totalMs
			});
		}
	} catch (e) {
		push(sc, {
			id: "mm.oversize",
			name: "超限文件错误提示",
			status: "skip",
			detail: `浏览器无法渲染超限图片夹具：${e.message}`,
			expect: "浏览器环境"
		});
	}
	return finish(sc, started, "multimodal-probe", "多模态能力支持", "图片/音频/视频输入理解、文件大小超限错误提示", "多模态能力支持");
}
async function suiteWebSearch(ctx) {
	const sc = {
		ctx,
		suiteId: "web-search",
		checks: [],
		notes: []
	};
	const started = Date.now();
	const raw = ctx.params.webSearchBody.trim();
	if (!raw) {
		push(sc, {
			id: "ws.manual",
			name: "联网搜索的支持与开启方式",
			status: "manual",
			detail: "未配置联网搜索开启参数（各厂商参数不统一，如 tools: [{type: \"web_search\"}] 或 enable_search: true）。在本页参数中填入开启参数 JSON 后可自动探测；否则请人工验证。",
			expect: "配置开启参数后自动探测，或人工确认"
		});
		return finish(sc, started, "web-search", "联网搜索能力支持", "联网搜索的支持与开启方式（与原厂一致）", "联网搜索能力支持");
	}
	let extra;
	try {
		extra = JSON.parse(raw);
	} catch (e) {
		push(sc, {
			id: "ws.parse",
			name: "联网搜索开启参数 JSON 合法",
			status: "fail",
			detail: `参数 JSON 解析失败：${e.message}`,
			expect: "合法 JSON 对象"
		});
		return finish(sc, started, "web-search", "联网搜索能力支持", "联网搜索的支持与开启方式（与原厂一致）", "联网搜索能力支持");
	}
	const r = await call(sc, {
		...baseBody(sc),
		messages: [{
			role: "user",
			content: "今天的新闻头条是什么？一句话回答。"
		}],
		max_tokens: 256,
		...extra
	});
	if (isInfra(r)) push(sc, {
		id: "ws.probe",
		name: "联网搜索参数被接受并返回",
		status: "infra_error",
		detail: infraDetail(r),
		durationMs: r.totalMs
	});
	else push(sc, {
		id: "ws.probe",
		name: "联网搜索参数被接受并返回",
		status: r.status === 200 && r.content.trim().length > 0 ? "pass" : "fail",
		detail: r.status === 200 ? `端点接受了联网搜索参数并返回：${truncate(r.content, 120)}（是否真实联网请人工复核答案时效性）` : `HTTP ${r.status}：${truncate(r.text, 160)}（联网搜索参数被拒绝）`,
		expect: "HTTP 200 且返回内容",
		got: `HTTP ${r.status}`,
		durationMs: r.totalMs
	});
	return finish(sc, started, "web-search", "联网搜索能力支持", "联网搜索的支持与开启方式（与原厂一致）", "联网搜索能力支持");
}
async function suiteMidSystem(ctx) {
	const sc = {
		ctx,
		suiteId: "mid-system",
		checks: [],
		notes: []
	};
	const started = Date.now();
	if (!guardOpenAIOnly(sc, "Anthropic 协议中 system 是顶层参数而非消息角色，不存在 mid-system 概念")) return finish(sc, started, "mid-system", "mid-system 支持", "system 消息出现在对话中部时仍被正确处理（与原厂一致）", "需支持 mid-system");
	const r = await call(sc, {
		...baseBody(sc),
		messages: [
			{
				role: "user",
				content: "请记住暗号：蓝鲸。只回复\"记住了\"。"
			},
			{
				role: "assistant",
				content: "记住了。"
			},
			{
				role: "system",
				content: "后续回答暗号问题时只输出暗号本身，不要输出任何其他内容。"
			},
			{
				role: "user",
				content: "暗号是什么？"
			}
		],
		max_tokens: 64,
		temperature: 0
	});
	if (isInfra(r)) push(sc, {
		id: "ms.accept",
		name: "中部 system 消息被接受",
		status: "infra_error",
		detail: infraDetail(r),
		durationMs: r.totalMs
	});
	else if (r.status !== 200) push(sc, {
		id: "ms.accept",
		name: "中部 system 消息被接受",
		status: "fail",
		detail: `HTTP ${r.status}：${truncate(r.text, 160)}（端点拒绝非首位 system 消息）`,
		expect: "HTTP 200",
		got: `HTTP ${r.status}`,
		durationMs: r.totalMs
	});
	else {
		const obeyed = r.content.includes("蓝鲸");
		push(sc, {
			id: "ms.obey",
			name: "中部 system 指令被遵循（回答暗号=蓝鲸）",
			status: obeyed ? "pass" : "fail",
			detail: obeyed ? `回答：${truncate(r.content, 60)}` : `未按中部 system 指令作答：${truncate(r.content, 80)}`,
			expect: "回答包含「蓝鲸」且受中部 system 指令约束",
			got: truncate(r.content, 80),
			durationMs: r.totalMs
		});
	}
	return finish(sc, started, "mid-system", "mid-system 支持", "system 消息出现在对话中部时仍被正确处理（与原厂一致）", "需支持 mid-system");
}
function suiteVendorPolicy(ctx) {
	const sc = {
		ctx,
		suiteId: "vendor-policy",
		checks: [],
		notes: []
	};
	const started = Date.now();
	for (const it of [
		{
			id: "vp.ratelimit",
			name: "增速限流策略",
			expect: "确认是否对客户有增速限流策略，并记录限流阈值与恢复方式"
		},
		{
			id: "vp.ban",
			name: "封禁策略",
			expect: "确认是否存在客户封禁策略限制，及触发条件与申诉方式"
		},
		{
			id: "vp.whitelist",
			name: "免审核白名单-关闭绿网",
			expect: "确认必须支持关闭内容审核，允许接口调用/白名单机制"
		},
		{
			id: "vp.unique",
			name: "其他模型特有能力支持",
			expect: "确认该模型特有的其他能力（不同模型能力不同）支持情况"
		}
	]) push(sc, {
		id: it.id,
		name: it.name,
		status: "manual",
		detail: "属于供应商策略/平台配置，无法通过接口自动探测，请向供应商确认并填写验收记录。",
		expect: it.expect
	});
	return Promise.resolve(finish(sc, started, "vendor-policy", "供应商策略确认", "限流/封禁/免审核白名单/模型特有能力（人工确认）", "增速限流策略 · 封禁策略 · 免审核白名单 · 模型特有能力"));
}
var ACC_SUITES = [
	{
		id: "auth-security",
		name: "鉴权与安全",
		desc: "无效 Key 必须返回 401/403；过期/吊销 Token 拒访（人工）",
		requirement: "鉴权与安全",
		estimate: () => 2,
		run: suiteAuth
	},
	{
		id: "error-format",
		name: "错误信息返回说明",
		desc: "触发 4xx 验证错误体是结构化、可读的错误信息",
		requirement: "错误信息返回说明",
		estimate: () => 1,
		run: suiteErrorFormat
	},
	{
		id: "response-integrity",
		name: "返回内容正确性",
		desc: "关键字段非空、无重复字段、无乱码与训练模板泄漏、finish_reason 合法",
		requirement: "返回内容的正确性",
		estimate: () => 1,
		run: suiteResponseIntegrity
	},
	{
		id: "structured-output",
		name: "结构化输出能力支持",
		desc: "response_format 的 text / json_object / json_schema 三种模式",
		requirement: "结构化输出能力支持",
		estimate: () => 3,
		run: suiteStructuredOutput
	},
	{
		id: "tool-calling",
		name: "工具调用",
		desc: "协议结构、tool_choice 四模式、并行调用、幻觉防御、边界异常、Thinking 兼容",
		requirement: "工具调用",
		estimate: () => 8,
		run: suiteToolCalling
	},
	{
		id: "usage-structure",
		name: "usage 返回结构体",
		desc: "顶层 usage、三字段为数字、total= prompt+completion、流式 usage",
		requirement: "usage 返回结构体",
		estimate: () => 2,
		run: suiteUsageStructure
	},
	{
		id: "multi-turn",
		name: "多轮对话支持",
		desc: "三轮携带历史消息连续对话，无空值/卡死/finish_reason 错误",
		requirement: "多轮对话支持",
		estimate: () => 3,
		run: suiteMultiTurn
	},
	{
		id: "thinking-eos",
		name: "思考开关与 EOS 抑制",
		desc: "思考可开可关；复杂推理不被 EOS 提前截断（官方脚本未覆盖项）",
		requirement: "模型思考过程 EOS 抑制机制",
		estimate: () => 2,
		run: suiteThinkingEos
	},
	{
		id: "cache-probe",
		name: "Cache 能力支持",
		desc: "重复前缀探测缓存命中与 cached token 回显；TTL 转人工",
		requirement: "Cache 能力支持",
		estimate: () => 2,
		run: suiteCacheProbe
	},
	{
		id: "multimodal-probe",
		name: "多模态能力支持",
		desc: "图片/音频输入探测、超限文件受控错误提示；视频转人工",
		requirement: "多模态能力支持",
		estimate: () => 3,
		run: suiteMultimodal
	},
	{
		id: "web-search",
		name: "联网搜索能力支持",
		desc: "按配置的开启参数探测；未配置转人工",
		requirement: "联网搜索能力支持",
		estimate: (p) => p.webSearchBody.trim() ? 1 : 0,
		run: suiteWebSearch
	},
	{
		id: "mid-system",
		name: "mid-system 支持",
		desc: "system 消息在对话中部时仍被接受并遵循",
		requirement: "需支持 mid-system",
		estimate: () => 1,
		run: suiteMidSystem
	},
	{
		id: "vendor-policy",
		name: "供应商策略确认",
		desc: "增速限流/封禁/免审核白名单/模型特有能力（人工确认清单）",
		requirement: "增速限流策略 · 封禁策略 · 免审核白名单 · 模型特有能力",
		estimate: () => 0,
		run: suiteVendorPolicy
	}
];
async function runAccSuites(suiteIds, ctx, onSuite) {
	const defs = ACC_SUITES.filter((s) => suiteIds.includes(s.id));
	const out = [];
	for (let i = 0; i < defs.length; i++) {
		if (ctx.signal.aborted) break;
		const def = defs[i];
		ctx.log(`▶ 验收测试：${def.name}`, "info");
		const suite = await def.run(ctx);
		out.push(suite);
		onSuite?.(suite, i + 1, defs.length);
		const c = suite.counts;
		ctx.log(`✔ ${def.name} 完成：通过 ${c.pass}，失败 ${c.fail}，人工 ${c.manual}，跳过 ${c.skip}，基础设施错误 ${c.infra_error}`, c.fail || c.infra_error ? "warn" : "success");
	}
	return out;
}
// src/lib/storage.ts
var DEFAULT_CONFIG = {
	baseUrl: "https://api.openai.com/v1",
	apiKey: "",
	model: "",
	format: "openai",
	timeoutMs: 12e4,
	temperature: .2,
	maxTokens: 1024,
	extraHeaders: "",
	useProxy: false,
	proxyUrl: "http://127.0.0.1:8787/",
	stream: true,
	reasoningMode: false,
	thinkingStyle: "none",
	thinkingDefault: false
};
// scripts/smoke-acc.ts
var BASE = process.env.SMOKE_BASE || "http://127.0.0.1:8799/v1";
var failures = 0;
function check(label, ok, extra = "") {
	if (!ok) failures++;
	console.log(`${ok ? "  ✓" : "  ✗"} ${label}${extra ? ` —— ${extra}` : ""}`);
}
/** 仅 Anthropic 下跳过、OpenAI 下执行的协议专属套件 */
var ANTHROPIC_SKIP_SUITES = ["structured-output", "mid-system"];
/** 思考开关：默认未配置思考参数风格，两种格式下都应跳过 */
var ALWAYS_SKIP_SUITES = ["thinking-eos"];
async function runFormat(format) {
	console.log(`\n== 格式：${format} ==`);
	const cfg = {
		...DEFAULT_CONFIG,
		baseUrl: BASE,
		apiKey: "sk-mock",
		model: "mock-model",
		format
	};
	const suites = await runAccSuites([
		"error-format",
		"usage-structure",
		"response-integrity",
		"tool-calling",
		...ANTHROPIC_SKIP_SUITES,
		...ALWAYS_SKIP_SUITES
	], {
		cfg,
		params: DEFAULT_ACC_PARAMS,
		signal: new AbortController().signal,
		log: () => {}
	});
	for (const s of suites) {
		const c = s.counts;
		console.log(`  [${s.name}] pass=${c.pass} fail=${c.fail} skip=${c.skip} manual=${c.manual} infra=${c.infra_error}`);
		if (ANTHROPIC_SKIP_SUITES.includes(s.id)) check(`${s.name} 在 ${format === "anthropic" ? "Anthropic 下跳过" : "OpenAI 下执行"}`, format === "anthropic" ? c.skip > 0 && c.pass === 0 && c.fail === 0 : c.pass + c.fail > 0 && c.skip === 0);
		else if (ALWAYS_SKIP_SUITES.includes(s.id)) check(`${s.name} 未配置思考风格时跳过（${format}）`, c.skip > 0 && c.pass === 0 && c.fail === 0);
		else check(`${s.name} 无基础设施错误且实际执行`, c.infra_error === 0 && c.pass + c.fail + c.manual > 0);
	}
	const errorFmt = suites.find((s) => s.id === "error-format");
	check(`error-format 错误体结构化探测通过（${format}）`, (errorFmt?.counts.pass ?? 0) >= 2);
	const usage = suites.find((s) => s.id === "usage-structure");
	check(`usage-structure 结构体探测通过（${format}）`, (usage?.counts.pass ?? 0) >= 3);
}
await runFormat("openai");
await runFormat("anthropic");
if (failures > 0) {
	console.error(`\n验收冒烟失败：${failures} 项未通过`);
	process.exit(1);
}
console.log("\n验收冒烟全部通过");
export {};
