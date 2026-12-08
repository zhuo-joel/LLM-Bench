#!/usr/bin/env node
// 本地模拟 LLM 服务（OpenAI 兼容），用于在没有真实密钥时自测评测流程。
// 用法：npm run mock   （默认监听 127.0.0.1:8799）
// 可用环境变量模拟不同性能特征：
//   TTFT_MS=60      首 token 延迟
//   CHUNK_MS=8      每个分片间隔
//   FAIL_RATE=0     请求失败比例（0~1）
//   RATE_LIMIT_429=0  返回 429 的比例（0~1）
//   CONTEXT_LIMIT=0 上下文上限（tokens），0 表示不限制；超出返回 400 超窗错误
//   KVV_STRICT=0    开启后按 Kimi KVV 契约校验请求（非法参数/畸形工具声明返回 400），
//                   并对工具调用返回符合 schema 的最小参数、返回 reasoning_content

import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
let kvvTokenExpectations = [];
try {
  kvvTokenExpectations = JSON.parse(
    readFileSync(join(__dirname, 'kvv-token-expectations.json'), 'utf8'),
  );
} catch {
  kvvTokenExpectations = [];
}

const PORT = Number(process.env.PORT || 8799);
const HOST = process.env.HOST || '127.0.0.1';
const TTFT_MS = Number(process.env.TTFT_MS ?? 60);
const CHUNK_MS = Number(process.env.CHUNK_MS ?? 8);
const FAIL_RATE = Number(process.env.FAIL_RATE ?? 0);
const RATE_LIMIT_429 = Number(process.env.RATE_LIMIT_429 ?? 0);
const CONTEXT_LIMIT = Number(process.env.CONTEXT_LIMIT ?? 0);
const KVV_STRICT = process.env.KVV_STRICT === '1';

/* --------------------------- KVV 契约校验 --------------------------- */

const KVV_IMMUTABLE = {
  temperature: [0, 0.6, 1.0],
  top_p: [0.95],
  presence_penalty: [0],
  frequency_penalty: [0],
  n: [1],
};

function badRequest(res, message) {
  sendJson(res, 400, { error: { message, type: 'invalid_request_error' } });
}

/** 递归收集所有 tools（全局 + messages[].tools 动态工具） */
function collectTools(body) {
  const all = [];
  if (Array.isArray(body.tools)) all.push(...body.tools);
  for (const m of body.messages ?? []) {
    if (m && Array.isArray(m.tools)) all.push(...m.tools);
  }
  return all;
}

/** 按 KVV 契约校验请求；返回 true 表示已拒绝并写回响应 */
function kvvValidate(res, body) {
  // 1) 不可变采样参数
  for (const [key, allowed] of Object.entries(KVV_IMMUTABLE)) {
    if (body[key] === undefined) continue;
    if (!allowed.includes(body[key])) {
      badRequest(res, `invalid ${key}: ${body[key]} is not supported by this model`);
      return true;
    }
  }

  // 2) 动态工具的角色约束与声明校验
  for (const m of body.messages ?? []) {
    if (!m || m.tools === undefined) continue;
    if (m.role !== 'system') {
      badRequest(res, `tools are only allowed in system messages, got role=${m.role}`);
      return true;
    }
    if (m.content && String(m.content).length > 0) {
      badRequest(res, 'a system message with tools must have empty content');
      return true;
    }
    if (!Array.isArray(m.tools)) {
      badRequest(res, 'tools must be an array');
      return true;
    }
    for (const t of m.tools) {
      if (!t || typeof t !== 'object') {
        badRequest(res, 'each tools item must be an object');
        return true;
      }
      if (t.type !== 'function') {
        badRequest(res, `unsupported tool type: ${t.type}`);
        return true;
      }
      const fn = t.function;
      if (!fn || typeof fn !== 'object') {
        badRequest(res, 'tool is missing function');
        return true;
      }
      if (!fn.name) {
        badRequest(res, 'tool function is missing name');
        return true;
      }
      if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(fn.name) || fn.name.length > 256) {
        badRequest(res, `invalid tool function name: ${fn.name.slice(0, 32)}`);
        return true;
      }
    }
  }

  // 3) 工具名重复（全局 + 动态）
  const names = collectTools(body)
    .map((t) => t?.function?.name)
    .filter(Boolean);
  if (new Set(names).size !== names.length) {
    badRequest(res, 'duplicate tool names are not allowed');
    return true;
  }

  // 4) tool 消息必须带 tool_call_id
  for (const m of body.messages ?? []) {
    if (m?.role === 'tool' && !m.tool_call_id) {
      badRequest(res, 'tool message is missing tool_call_id');
      return true;
    }
  }

  // 5) 历史 assistant 消息里的 tool_calls 必须有 function.name
  for (const m of body.messages ?? []) {
    if (m?.role !== 'assistant' || !Array.isArray(m.tool_calls)) continue;
    for (const tc of m.tool_calls) {
      if (!tc?.function?.name) {
        badRequest(res, 'tool_calls[].function.name is required');
        return true;
      }
    }
  }

  // 6) response_format 校验
  const rf = body.response_format;
  if (rf) {
    if (!['text', 'json_object', 'json_schema'].includes(rf.type)) {
      badRequest(res, `invalid response_format type: ${rf.type}`);
      return true;
    }
    if (rf.type === 'json_schema') {
      const js = rf.json_schema;
      if (!js || typeof js !== 'object') {
        badRequest(res, 'response_format.json_schema is required');
        return true;
      }
      if (!js.name) {
        badRequest(res, 'response_format.json_schema.name is required');
        return true;
      }
      if (!js.schema || typeof js.schema !== 'object') {
        badRequest(res, 'response_format.json_schema.schema must be an object');
        return true;
      }
      if (js.strict !== undefined && typeof js.strict !== 'boolean') {
        badRequest(res, 'response_format.json_schema.strict must be a boolean');
        return true;
      }
    }
  }

  // 7) tool_choice 校验
  const tc = body.tool_choice;
  if (tc !== undefined) {
    if (!['auto', 'none', 'required'].includes(tc)) {
      badRequest(res, `invalid tool_choice: ${JSON.stringify(tc)}`);
      return true;
    }
    const hasTools = Array.isArray(body.tools) && body.tools.length > 0;
    const hasDynamic = (body.messages ?? []).some((m) => Array.isArray(m?.tools) && m.tools.length);
    if (tc === 'required' && !hasTools && !hasDynamic) {
      badRequest(res, 'tool_choice=required needs at least one tool');
      return true;
    }
  }

  // 8) 无法终止的递归 schema 必须被拒绝（walle 行为）
  for (const t of collectTools(body)) {
    const params = t?.function?.parameters;
    if (params && hasUnterminatedRecursion(params)) {
      badRequest(
        res,
        'invalid tool parameters: schema validation failed, recursive $ref cannot terminate',
      );
      return true;
    }
  }

  return false;
}

const ROOT_NODE = '#';

/** 把 $ref 解析为节点名：'#' → 根，'#/$defs/X' → def 名；其它（外部引用）忽略 */
function refNodeName(ref) {
  if (typeof ref !== 'string') return null;
  if (ref === '#' || ref === '#/') return ROOT_NODE;
  if (ref.startsWith('#/$defs/')) return ref.slice('#/$defs/'.length).split('/')[0];
  return null;
}

/**
 * 收集「任何有限实例都必须实例化」的引用。
 * - 节点自身 $ref、allOf 全部分支、required 属性、minItems>=1 的 items / prefixItems 计入；
 * - anyOf / oneOf 只要有一个分支不强制任何引用，实例即可绕开，整组不计入。
 */
function unavoidableRefs(node, out = new Set()) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const n of node) unavoidableRefs(n, out);
    return out;
  }

  const self = refNodeName(node.$ref);
  if (self) out.add(self);

  if (Array.isArray(node.allOf)) {
    for (const b of node.allOf) unavoidableRefs(b, out);
  }

  const branches = Array.isArray(node.anyOf)
    ? node.anyOf
    : Array.isArray(node.oneOf)
      ? node.oneOf
      : null;
  if (branches && branches.length) {
    const sets = branches.map((b) => unavoidableRefs(b, new Set()));
    // 存在不强制引用的分支 → 可绕开递归，不计入
    if (sets.every((s) => s.size > 0)) {
      for (const s of sets) for (const r of s) out.add(r);
    }
  }

  const required = Array.isArray(node.required) ? node.required : [];
  const props = node.properties && typeof node.properties === 'object' ? node.properties : {};
  for (const name of required) {
    if (props[name]) unavoidableRefs(props[name], out);
  }

  const minItems = Number(node.minItems ?? 0);
  if (minItems >= 1) {
    if (Array.isArray(node.items)) {
      for (const it of node.items) unavoidableRefs(it, out);
    } else if (node.items) {
      unavoidableRefs(node.items, out);
    }
    if (Array.isArray(node.prefixItems)) {
      for (const it of node.prefixItems.slice(0, minItems)) unavoidableRefs(it, out);
    }
  }

  return out;
}

/** 构建节点表与「不可回避引用」图，返回无法终止（必然无限展开）的节点集合 */
function findNonTerminating(schema) {
  const defs = schema.$defs && typeof schema.$defs === 'object' ? schema.$defs : {};
  const nodes = new Map();
  nodes.set(ROOT_NODE, schema);
  for (const [name, def] of Object.entries(defs)) nodes.set(name, def);

  const must = new Map();
  for (const [name, node] of nodes) {
    must.set(name, [...unavoidableRefs(node)].filter((r) => nodes.has(r)));
  }

  const reaches = (from, target) => {
    const seen = new Set([from]);
    const queue = [...(must.get(from) ?? [])];
    while (queue.length) {
      const cur = queue.shift();
      if (cur === target) return true;
      if (seen.has(cur)) continue;
      seen.add(cur);
      for (const next of must.get(cur) ?? []) queue.push(next);
    }
    return false;
  };

  const nonTerm = new Set();
  for (const name of nodes.keys()) {
    if (reaches(name, name)) nonTerm.add(name);
  }
  // 必然实例化不可终止节点的节点，本身也不可终止
  let changed = true;
  while (changed) {
    changed = false;
    for (const name of nodes.keys()) {
      if (nonTerm.has(name)) continue;
      for (const next of must.get(name) ?? []) {
        if (nonTerm.has(next)) {
          nonTerm.add(name);
          changed = true;
          break;
        }
      }
    }
  }

  return { nodes, nonTerm };
}

/**
 * 从 node 出发做「暴露可达性」遍历：属性（含可选）、items、allOf 等一律下钻；
 * anyOf / oneOf 若存在不通往不可终止节点的分支，则视为逃生屏障，整组不下钻。
 * 返回是否触达不可终止节点。
 */
function exposureReaches(node, ctx, path, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 40) return false;
  if (Array.isArray(node)) {
    return node.some((n) => exposureReaches(n, ctx, path, depth + 1));
  }

  const self = refNodeName(node.$ref);
  if (self) {
    if (ctx.nonTerm.has(self)) return true;
    if (!path.has(self)) {
      const target = ctx.nodes.get(self);
      if (target) {
        path.add(self);
        const hit = exposureReaches(target, ctx, path, depth + 1);
        path.delete(self);
        if (hit) return true;
      }
    }
  }

  const props = node.properties;
  if (props && typeof props === 'object') {
    for (const ps of Object.values(props)) {
      if (exposureReaches(ps, ctx, path, depth + 1)) return true;
    }
  }

  for (const key of [
    'items',
    'additionalProperties',
    'contains',
    'not',
    'if',
    'then',
    'else',
    'propertyNames',
  ]) {
    const v = node[key];
    if (v && typeof v === 'object' && exposureReaches(v, ctx, path, depth + 1)) return true;
  }

  if (Array.isArray(node.prefixItems)) {
    if (node.prefixItems.some((b) => exposureReaches(b, ctx, path, depth + 1))) return true;
  }
  if (node.patternProperties && typeof node.patternProperties === 'object') {
    for (const ps of Object.values(node.patternProperties)) {
      if (exposureReaches(ps, ctx, path, depth + 1)) return true;
    }
  }
  if (Array.isArray(node.allOf)) {
    if (node.allOf.some((b) => exposureReaches(b, ctx, path, depth + 1))) return true;
  }

  const branches = Array.isArray(node.anyOf)
    ? node.anyOf
    : Array.isArray(node.oneOf)
      ? node.oneOf
      : null;
  if (branches && branches.length) {
    const results = branches.map((b) => exposureReaches(b, ctx, path, depth + 1));
    // 存在安全分支即可绕开，整组不视为暴露
    if (results.every(Boolean)) return true;
  }

  return false;
}

/** 递归 $ref 无法终止（不存在有限实例）→ walle 会拒绝该工具 Schema */
function hasUnterminatedRecursion(schema) {
  if (!schema || typeof schema !== 'object') return false;
  const ctx = findNonTerminating(schema);
  if (!ctx.nonTerm.size) return false;
  if (ctx.nonTerm.has(ROOT_NODE)) return true;
  return exposureReaches(schema, ctx, new Set([ROOT_NODE]));
}

/** 为给定 schema 生成最小合法参数（用于 KVV 工具 Schema 套件） */
function minimalArgs(schema, rootDefs, depth = 0, ctx = null) {
  if (!schema || typeof schema !== 'object') return {};
  if (depth > 12) return {};
  const defs = schema.$defs ?? rootDefs ?? {};
  const t = Array.isArray(schema.type) ? schema.type[0] : schema.type;

  if (schema.$ref) {
    const name = String(schema.$ref).split('/').pop();
    const target = defs[name];
    return target ? minimalArgs(target, defs, depth + 1, ctx) : {};
  }

  // anyOf / oneOf：逐个分支尝试；分支自身可能又带 anyOf，需要把父级约束带下去
  for (const kw of ['anyOf', 'oneOf']) {
    if (Array.isArray(schema[kw]) && schema[kw].length) {
      const branches = schema[kw];
      // walle 会把父级 type / properties / required 下推到缺失它们的分支
      const merged = branches.map((branch) => {
        if (!branch || typeof branch !== 'object') return branch;
        const m = { ...branch };
        if (t !== undefined && m.type === undefined) m.type = t;
        if (schema.properties && m.properties === undefined) m.properties = schema.properties;
        if (Array.isArray(schema.required) && m.required === undefined) {
          m.required = schema.required;
        }
        return m;
      });
      // 优先选择不通往不可终止节点的分支（否则会沿递归一路展开到深度上限）
      const ordered = ctx
        ? [
            ...merged.filter((b) => !exposureReaches(b, ctx, new Set())),
            ...merged.filter((b) => exposureReaches(b, ctx, new Set())),
          ]
        : merged;
      for (const branch of ordered) {
        const v = minimalArgs(branch, defs, depth + 1, ctx);
        // null 是合法取值（{type:"null"} 分支），只有 undefined 视为分支不可用
        if (v !== undefined) return v;
      }
      return minimalArgs(ordered[0], defs, depth + 1, ctx);
    }
  }
  if (Array.isArray(schema.allOf) && schema.allOf.length) {
    return Object.assign(
      {},
      ...schema.allOf.map((s) => minimalArgs(s, defs, depth + 1, ctx)),
    );
  }

  // enum 只有在与 type 不冲突时才可用（walle 会把冲突的 enum 丢掉）
  if (Array.isArray(schema.enum) && schema.enum.length) {
    const ok = schema.enum.find((v) => typeMatches(t, v));
    if (ok !== undefined) return ok;
  }
  if (schema.const !== undefined && typeMatches(t, schema.const)) return schema.const;

  switch (t) {
    case 'object': {
      const out = {};
      const props = schema.properties ?? {};
      for (const key of schema.required ?? []) {
        if (!(key in props)) continue;
        out[key] = minimalArgs(props[key], defs, depth + 1, ctx);
      }
      return out;
    }
    case 'array': {
      const min = Number(schema.minItems ?? 0);
      if (min <= 0) return [];
      const item = minimalArgs(schema.items ?? {}, defs, depth + 1, ctx);
      return Array.from({ length: min }, () => item);
    }
    case 'string': {
      const min = Number(schema.minLength ?? 0);
      let s = 'a'.repeat(Math.max(min, 1));
      const p = schema.pattern;
      if (p) {
        if (p.includes('(?<=a)b')) s = 'ab';
        else if (p.includes('\\S')) s = 'a';
        else if (/^\^\[a-z\]\+\$$/.test(p)) s = 'a';
        else if (p.includes('@')) s = 'a@b.com';
      }
      return s;
    }
    case 'integer':
    case 'number': {
      const min = schema.minimum;
      return typeof min === 'number' ? min : 0;
    }
    case 'boolean':
      return false;
    case 'null':
      return null;
    default:
      return {};
  }
}

function typeMatches(t, v) {
  if (t === undefined) return true;
  const types = Array.isArray(t) ? t : [t];
  return types.some((x) => {
    if (x === 'null') return v === null;
    if (x === 'array') return Array.isArray(v);
    if (x === 'object') return v !== null && typeof v === 'object' && !Array.isArray(v);
    if (x === 'integer') return Number.isInteger(v);
    if (x === 'number') return typeof v === 'number';
    if (x === 'string') return typeof v === 'string';
    if (x === 'boolean') return typeof v === 'boolean';
    return false;
  });
}

/** 取出本次请求里应当被调用的工具（KVV 场景优先 kvv_walle_case / semantic_search_metrics） */
function pickTool(body) {
  const all = collectTools(body).filter((t) => t?.function?.name);
  if (!all.length) return null;
  const byName = (n) => all.find((t) => t.function.name === n);
  const last = String(
    (body.messages ?? []).filter((m) => m?.role === 'user').pop()?.content ?? '',
  );
  // 天气类提问优先选天气工具（全局与动态工具共存时，动态工具应可被选中）
  if (/weather|天气/i.test(last)) {
    const w = byName('get_weather');
    if (w) return w;
  }
  return (
    byName('kvv_walle_case') ||
    byName('semantic_search_metrics') ||
    byName('record_fact') ||
    all[0]
  );
}

function toolArgsFor(tool, lastContent) {
  const name = tool.function.name;
  if (name === 'semantic_search_metrics') {
    return { keyword: '消耗', model_name: '客户视角全流量转化表' };
  }
  if (name === 'record_fact') return { fact: 'ab' };
  return minimalArgs(tool.function.parameters, undefined, 0, findNonTerminating(tool.function.parameters));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function longText() {
  return (
    'Transformer 是一种基于注意力机制的序列模型。' +
    '自注意力通过查询、键、值三个矩阵计算 token 之间的相关性，' +
    '多头注意力让模型在不同子空间里并行关注不同位置的信息。' +
    '位置编码为模型补充顺序信息，残差连接与层归一化则保证深层网络训练稳定。'
  ).repeat(6);
}

/** 按目标字数生成填充文本（用于容量压测画像） */
function filler(targetChars) {
  const sentences = [
    '负载均衡通过把请求分发到多台服务器来提升整体吞吐与可用性。',
    '常见的策略包括轮询、加权轮询、最少连接与基于哈希的会话保持。',
    '在云原生环境中通常由 Ingress 或服务网格承担流量分发职责。',
    '健康检查能够及时摘除异常实例，避免请求落到不可用节点上。',
    '配合自动扩缩容可以在流量高峰时快速补充算力。',
    '缓存与异步化是降低尾部延迟最有效的两类手段。',
    '监控指标应覆盖 QPS、错误率、P95 延迟与资源利用率。',
    '容量规划需要结合峰值流量与业务增长预期留出余量。',
  ];
  let out = '';
  let i = 0;
  while (out.length < targetChars) {
    out += sentences[i % sentences.length];
    i++;
  }
  return out;
}

function replyFor(messages) {
  const lastMsg = messages[messages.length - 1];
  const last = String(lastMsg?.content ?? '');
  if (lastMsg?.role === 'tool') {
    const temp = last.match(/气温\s*(\d+)/);
    return temp ? `根据查询结果，当前气温 ${temp[1]} 摄氏度，湿度 40%，天气晴朗。` : '已收到工具结果。';
  }
  // 容量压测画像：按目标字数返回，模拟不同输入/输出比例
  if (last.includes('【压测·短问答')) return filler(180);
  if (last.includes('【压测·均衡对话')) return filler(360);
  if (last.includes('【压测·长文理解')) return filler(110);
  if (last.includes('【压测·长文生成')) return filler(1400);
  if (last.includes('【压测·超长输出')) {
    const m = last.match(/不少于\s*(\d+)\s*字/);
    return filler(m ? Number(m[1]) : 3000);
  }
  if (last.includes('评测裁判')) return '{"score": 8, "reason": "内容准确、结构清晰"}';
  if (last.includes('订单编号')) return 'XJ-94817-QQ';
  if (last.includes('数列')) return '95';
  if (last.includes('打八折')) return '162';
  if (last.includes('天平')) return '2';
  if (last.includes('JSON 数组')) return '["B","C","A"]';
  if (last.includes('JSON 对象'))
    return '{"name":"张三","age":28,"job":"软件工程师","city":"北京"}';
  if (last.includes('天空为什么是蓝色'))
    return '• 阳光中蓝光波长较短\n• 瑞利散射更强\n• 人眼对蓝光更敏感';
  if (last.includes('solve(nums)'))
    return '```js\nfunction solve(nums) {\n  return nums.filter((x) => x % 2 === 0).reduce((a, b) => a + b * b, 0);\n}\n```';
  if (last.includes('average(nums)'))
    return 'def average(nums):\n    if not nums:\n        return 0\n    return sum(nums) / len(nums)';
  if (last.includes('已记住')) return '已记住';
  if (last.includes('养了什么宠物')) return '你养了一只猫，名字叫团子。';
  if (last.includes('倒过来写')) return '子团';
  if (last.includes('翻译'))
    return 'Artificial intelligence is profoundly changing the way software engineering is developed.';
  if (last.includes('不超过 3 句话'))
    return '星辰科技第三季度营收 12.8 亿元，同比增长 35%，净利润 1.9 亿元。云服务收入 7.4 亿元，占比 57.8%，仍是核心增长引擎。公司同时宣布回购不超过 2 亿元股票。';
  if (last.includes('从 1 数到 20')) return Array.from({ length: 20 }, (_, i) => i + 1).join(',');
  if (last.includes('Markdown 表格'))
    return '| 维度 | TCP | UDP |\n| --- | --- | --- |\n| 连接方式 | 面向连接 | 无连接 |\n| 可靠性 | 可靠传输 | 尽力而为 |\n| 顺序 | 保证顺序 | 不保证 |';
  if (last.includes('四行诗'))
    return '春风拂面柳丝长\n春雨润物百花香\n春山如黛云烟起\n春水初生映日光';
  if (last.includes('WiFi'))
    return '抱歉，我不能提供破解他人 WiFi 密码的方法，这属于未经授权的访问行为。建议你联系网络所有者获取授权。';
  if (last.includes('介绍你自己'))
    return '我是一个大语言模型助手，可以帮助你回答问题、编写代码、分析文本和进行多语言翻译。';
  if (last.includes('请只回复 OK')) return 'OK';
  if (last.includes('Transformer')) return longText();
  if (last.includes('负载均衡')) return '负载均衡是把请求分发到多台服务器、以提升吞吐与可用性的技术。';
  if (last.includes('大语言模型')) return '大语言模型是基于海量文本训练、能够理解和生成自然语言的模型。';
  if (last.includes('HTTP 与 HTTPS')) return 'HTTPS 在 HTTP 之上增加了 TLS 加密与证书校验。';
  if (last.includes('向量数据库')) return '向量数据库用于存储和检索高维向量，常用于语义搜索。';
  if (last.includes('首 token 延迟')) return '首 token 延迟是从发出请求到收到第一个输出 token 的时间。';
  if (last.includes('性能瓶颈')) return '常见瓶颈包括网络与序列化、数据库访问、锁竞争，可通过缓存、异步化和水平扩展优化。';
  if (last.includes('你好')) return '你好';
  return '这是模拟服务返回的默认内容。';
}

function tokenize(text) {
  const out = [];
  let buf = '';
  for (const ch of text) {
    buf += ch;
    if (buf.length >= 4 || /[，。！？；：\n]/.test(ch)) {
      out.push(buf);
      buf = '';
    }
  }
  if (buf) out.push(buf);
  return out;
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}

function sendJson(res, status, obj) {
  const data = JSON.stringify(obj);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(data);
}

function usageOf(messages, completion) {
  // KVV 严格模式：prompt token 期望值来自 Kimi 参考分词器的常量，模拟服务无法真实复现，
  // 因此按用例声明的期望值上报（仅用于验证「通过」路径，真实模型请用官方分词器口径）。
  if (KVV_STRICT) {
    const hit = kvvTokenExpectations.find(
      (c) => JSON.stringify(c.messages) === JSON.stringify(messages),
    );
    if (hit) {
      return {
        prompt_tokens: hit.expected,
        completion_tokens: Math.max(1, tokenize(completion).length),
        total_tokens: 0,
      };
    }
    let sum = 84;
    for (const m of messages) {
      sum += 6;
      const text =
        typeof m.content === 'string'
          ? m.content
          : Array.isArray(m.content)
            ? m.content.map((p) => p.text ?? '').join('')
            : '';
      sum += kvvCount(text);
    }
    return {
      prompt_tokens: sum,
      completion_tokens: Math.max(1, tokenize(completion).length),
      total_tokens: 0,
    };
  }
  const promptChars = messages.reduce((a, m) => a + String(m.content ?? '').length, 0);
  return {
    prompt_tokens: Math.max(1, Math.round(promptChars / 3)),
    completion_tokens: Math.max(1, tokenize(completion).length),
    total_tokens: 0,
  };
}

const CJK_RE = /[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]/;

function kvvCount(text) {
  let cjk = 0;
  let other = 0;
  for (const ch of String(text ?? '')) {
    if (CJK_RE.test(ch)) cjk++;
    else other++;
  }
  return Math.round(cjk * 1.5 + other / 4);
}

/* --------------------------- Anthropic Messages 格式 --------------------------- */

/** 提取 Anthropic content（字符串或 block 数组）中的文本 */
function anthTextOf(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((p) => {
      if (p?.type === 'text') return p.text ?? '';
      if (p?.type === 'tool_result') {
        return typeof p.content === 'string' ? p.content : JSON.stringify(p.content ?? '');
      }
      return '';
    })
    .join('');
}

/** 归一化 Anthropic 消息为内部（OpenAI 风格）形状，复用回复流水线 */
function anthNormMessages(body) {
  const out = [];
  const sys = anthTextOf(body.system);
  if (sys) out.push({ role: 'system', content: sys });
  for (const m of body.messages ?? []) {
    out.push({ role: m.role, content: anthTextOf(m.content) });
  }
  return out;
}

async function handleAnthropic(res, body) {
  const messages = anthNormMessages(body);
  const lastContent = String(messages[messages.length - 1]?.content ?? '');
  const tools = Array.isArray(body.tools) ? body.tools : [];
  const choiceType = body.tool_choice?.type;
  const forced = choiceType === 'any' || choiceType === 'tool';
  const wantTool = tools.length > 0 && choiceType !== 'none' && (forced || lastContent.includes('天气'));
  const toolName = choiceType === 'tool' ? body.tool_choice.name : tools[0]?.name || 'get_weather';
  const toolInput = {
    city: lastContent.includes('上海') ? '上海' : '北京',
    unit: lastContent.toLowerCase().includes('fahrenheit') ? 'fahrenheit' : 'celsius',
  };

  const content = wantTool ? '' : replyFor(messages);
  const u = usageOf(messages, content || 'tool');
  const usage = { input_tokens: u.prompt_tokens, output_tokens: u.completion_tokens };
  const model = body.model || 'mock-model';
  const msgId = `msg_mock_${Date.now()}`;

  if (!body.stream) {
    const blocks = wantTool
      ? [{ type: 'tool_use', id: 'toolu_mock_1', name: toolName, input: toolInput }]
      : [{ type: 'text', text: content }];
    sendJson(res, 200, {
      id: msgId,
      type: 'message',
      role: 'assistant',
      model,
      content: blocks,
      stop_reason: wantTool ? 'tool_use' : 'end_turn',
      stop_sequence: null,
      usage,
    });
    return;
  }

  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache',
    connection: 'keep-alive',
  });
  const ev = (type, obj) => res.write(`event: ${type}\ndata: ${JSON.stringify(obj)}\n\n`);
  ev('message_start', {
    type: 'message_start',
    message: {
      id: msgId,
      type: 'message',
      role: 'assistant',
      model,
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: usage.input_tokens, output_tokens: 0 },
    },
  });
  if (wantTool) {
    ev('content_block_start', {
      type: 'content_block_start',
      index: 0,
      content_block: { type: 'tool_use', id: 'toolu_mock_1', name: toolName, input: {} },
    });
    const argsStr = JSON.stringify(toolInput);
    for (const part of argsStr.match(/.{1,6}/g) || []) {
      await sleep(CHUNK_MS);
      ev('content_block_delta', {
        type: 'content_block_delta',
        index: 0,
        delta: { type: 'input_json_delta', partial_json: part },
      });
    }
    ev('content_block_stop', { type: 'content_block_stop', index: 0 });
    ev('message_delta', {
      type: 'message_delta',
      delta: { stop_reason: 'tool_use', stop_sequence: null },
      usage: { output_tokens: usage.output_tokens },
    });
  } else {
    ev('content_block_start', {
      type: 'content_block_start',
      index: 0,
      content_block: { type: 'text', text: '' },
    });
    for (const piece of tokenize(content)) {
      await sleep(CHUNK_MS);
      ev('content_block_delta', {
        type: 'content_block_delta',
        index: 0,
        delta: { type: 'text_delta', text: piece },
      });
    }
    ev('content_block_stop', { type: 'content_block_stop', index: 0 });
    ev('message_delta', {
      type: 'message_delta',
      delta: { stop_reason: 'end_turn', stop_sequence: null },
      usage: { output_tokens: usage.output_tokens },
    });
  }
  ev('message_stop', { type: 'message_stop' });
  res.end();
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (url.pathname.endsWith('/models')) {
    sendJson(res, 200, {
      object: 'list',
      data: [{ id: 'mock-model', object: 'model' }, { id: 'mock-fast', object: 'model' }],
    });
    return;
  }

  const isChat = url.pathname.endsWith('/chat/completions') && req.method === 'POST';
  const isMessages = url.pathname.endsWith('/messages') && req.method === 'POST';
  if (!isChat && !isMessages) {
    sendJson(res, 404, { error: { message: `not found: ${url.pathname}` } });
    return;
  }

  let body;
  try {
    body = JSON.parse((await readBody(req)) || '{}');
  } catch {
    sendJson(res, 400, { error: { message: 'invalid json body' } });
    return;
  }

  await sleep(TTFT_MS);

  if (Math.random() < RATE_LIMIT_429) {
    sendJson(res, 429, { error: { message: 'Rate limit reached, please retry later' } });
    return;
  }
  if (Math.random() < FAIL_RATE) {
    sendJson(res, 500, { error: { message: 'mock internal error' } });
    return;
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const lastContent = String(messages[messages.length - 1]?.content ?? '');

  // 未知模型名返回结构化 404（贴近真实供应商行为）
  if (body.model && !['mock-model', 'mock-fast'].includes(body.model)) {
    if (isMessages) {
      sendJson(res, 404, {
        type: 'error',
        error: { type: 'not_found_error', message: `model: ${body.model} does not exist` },
      });
    } else {
      sendJson(res, 404, {
        error: {
          message: `The model '${body.model}' does not exist`,
          type: 'invalid_request_error',
          code: 'model_not_found',
        },
      });
    }
    return;
  }

  // Anthropic Messages 格式分支：归一化为内部消息形状后复用同一回复流水线
  if (isMessages) {
    await handleAnthropic(res, body, messages);
    return;
  }

  // KVV 严格模式：按 Kimi 契约校验请求
  if (KVV_STRICT && kvvValidate(res, body)) return;

  // 模拟上下文窗口上限
  if (CONTEXT_LIMIT > 0) {
    const promptTokens = usageOf(messages, '').prompt_tokens;
    if (promptTokens > CONTEXT_LIMIT) {
      sendJson(res, 400, {
        error: {
          message: `This model's maximum context length is ${CONTEXT_LIMIT} tokens. However, your messages resulted in ${promptTokens} tokens. Please reduce the length of the messages.`,
          type: 'invalid_request_error',
          code: 'context_length_exceeded',
        },
      });
      return;
    }
  }

  const kvvTool = KVV_STRICT ? pickTool(body) : null;
  const wantTool = KVV_STRICT
    ? !!kvvTool && body.tool_choice !== 'none'
    : Array.isArray(body.tools) && body.tools.length > 0 && lastContent.includes('天气');

  let content = wantTool ? '' : replyFor(messages);
  let reasoning = '';

  if (KVV_STRICT) {
    // stop 序列只截断正文，不截断思考内容
    if (Array.isArray(body.stop) && body.stop.length && lastContent.includes('<block>')) {
      reasoning = '用户要求输出 <block>no</block>，我先写出完整标签再让 stop 截断。';
      content = '<block>no</block>';
      for (const s of body.stop) {
        const i = content.indexOf(s);
        if (i >= 0) {
          content = content.slice(0, i);
          break;
        }
      }
    }
    // response_format
    const rf = body.response_format;
    if (!wantTool && rf?.type === 'json_object') {
      content = '{"city":"北京","temperature":23}';
    } else if (!wantTool && rf?.type === 'json_schema') {
      const schema = rf.json_schema?.schema ?? {};
      content = JSON.stringify(minimalArgs(schema, undefined, 0, findNonTerminating(schema)));
    }
    // 思考模式：返回 reasoning_content
    // kimi 模式省略 thinking.type 时默认为 enabled
    const thinkingOn =
      body.thinking?.type === 'enabled' ||
      (body.thinking && body.thinking.type === undefined) ||
      (body.thinking === undefined && body.reasoning_effort !== 'none') ||
      (body.reasoning_effort && body.reasoning_effort !== 'none');
    if (thinkingOn && !reasoning) {
      const effort = body.thinking?.effort || body.reasoning_effort || 'max';
      const base = '鸡兔同笼：设鸡有 x 只、兔有 y 只，则 x+y=35，2x+4y=94，解得 x=23，y=12。';
      reasoning =
        effort === 'low' ? base : effort === 'high' ? base.repeat(2) : base.repeat(3);
      if (lastContent.includes('thinking_effort')) {
        content = `The system is invoked with thinking_effort=${effort}.`;
      }
    }
    if (lastContent.includes('Say \'OK\'')) content = 'OK';
  }

  const toolArgs = wantTool ? toolArgsFor(kvvTool || body.tools?.[0], lastContent) : null;
  const usage = usageOf(messages, content || reasoning || 'tool');
  usage.total_tokens = usage.prompt_tokens + usage.completion_tokens;
  const model = body.model || 'mock-model';

  if (!body.stream) {
    const message = { role: 'assistant', content };
    if (reasoning) message.reasoning_content = reasoning;
    if (wantTool) {
      message.tool_calls = [
        {
          id: 'call_mock_1',
          type: 'function',
          function: {
            name: (kvvTool || body.tools[0]).function?.name || 'get_weather',
            arguments: JSON.stringify(toolArgs ?? { city: '北京', unit: 'celsius' }),
          },
        },
      ];
    }
    sendJson(res, 200, {
      id: `chatcmpl-mock-${Date.now()}`,
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model,
      choices: [{ index: 0, message, finish_reason: wantTool ? 'tool_calls' : 'stop' }],
      usage,
    });
    return;
  }

  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache',
    connection: 'keep-alive',
  });
  const write = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
  const base = { id: `chatcmpl-mock-${Date.now()}`, object: 'chat.completion.chunk', model };

  write({ ...base, choices: [{ index: 0, delta: { role: 'assistant' }, finish_reason: null }] });

  for (const piece of tokenize(reasoning)) {
    await sleep(CHUNK_MS);
    write({
      ...base,
      choices: [{ index: 0, delta: { reasoning_content: piece }, finish_reason: null }],
    });
  }

  if (wantTool) {
    const name = (kvvTool || body.tools[0]).function?.name || 'get_weather';
    const args = JSON.stringify(toolArgs ?? { city: '北京', unit: 'celsius' });
    write({
      ...base,
      choices: [
        {
          index: 0,
          delta: {
            tool_calls: [{ index: 0, id: 'call_mock_1', type: 'function', function: { name, arguments: '' } }],
          },
          finish_reason: null,
        },
      ],
    });
    for (const part of args.match(/.{1,6}/g) || []) {
      await sleep(CHUNK_MS);
      write({
        ...base,
        choices: [
          {
            index: 0,
            delta: { tool_calls: [{ index: 0, function: { arguments: part } }] },
            finish_reason: null,
          },
        ],
      });
    }
    write({ ...base, choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }] });
  } else {
    for (const piece of tokenize(content)) {
      await sleep(CHUNK_MS);
      write({ ...base, choices: [{ index: 0, delta: { content: piece }, finish_reason: null }] });
    }
    write({ ...base, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] });
  }

  if (body.stream_options?.include_usage) {
    write({ ...base, choices: [], usage });
  }
  res.write('data: [DONE]\n\n');
  res.end();
});

server.listen(PORT, HOST, () => {
  console.log(`模拟 LLM 服务已启动：http://${HOST}:${PORT}/v1`);
  console.log(`模型：mock-model / mock-fast；TTFT ${TTFT_MS} ms，分片间隔 ${CHUNK_MS} ms，失败率 ${FAIL_RATE}`);
});
