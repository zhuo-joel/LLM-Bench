// walle / MFJS 工具参数 Schema 的分类、包装与校验。
// 逻辑与 KVV `tests/tool_call_json_schema/validator.py` 保持一致：
//   classify_case → wrap_schema_as_parameter_property → strip default → 本地 jsonschema 校验。

import Ajv2020 from 'ajv/dist/2020';
import type { ErrorObject } from 'ajv';

export const KVV_TOOL_NAME = 'kvv_walle_case';

const TOOL_KEYWORDS = [
  'tool',
  'function',
  'tool_call',
  'function_call',
  'arguments',
  'parameters',
];

export interface WalleCase {
  suite: string;
  line: number;
  schema: unknown;
}

export interface GoCase {
  id: string;
  accepted: boolean;
  schema: any;
  canonical?: any;
}

/* ------------------------------ 基础工具 ------------------------------ */

export function hasNonFiniteNumber(value: unknown): boolean {
  if (typeof value === 'number') return !Number.isFinite(value);
  if (Array.isArray(value)) return value.some(hasNonFiniteNumber);
  if (value && typeof value === 'object') {
    return Object.values(value as object).some(hasNonFiniteNumber);
  }
  return false;
}

export function isObjectParameterSchema(schema: unknown): boolean {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return false;
  const s = schema as Record<string, unknown>;
  const t = s.type;
  const isObj = t === 'object' || (Array.isArray(t) && t.includes('object'));
  return isObj && !!s.properties && typeof s.properties === 'object';
}

function collectRefs(obj: unknown, out: string[] = []): string[] {
  if (obj && typeof obj === 'object') {
    if (Array.isArray(obj)) {
      for (const item of obj) collectRefs(item, out);
      return out;
    }
    const rec = obj as Record<string, unknown>;
    if (typeof rec.$ref === 'string') out.push(rec.$ref);
    for (const v of Object.values(rec)) collectRefs(v, out);
  }
  return out;
}

function rewriteRootRefs(obj: unknown, targetRef: string): unknown {
  if (Array.isArray(obj)) return obj.map((i) => rewriteRootRefs(i, targetRef));
  if (obj && typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      out[k] = k === '$ref' && v === '#' ? targetRef : rewriteRootRefs(v, targetRef);
    }
    return out;
  }
  return obj;
}

function rewriteAbsoluteRefs(obj: unknown, prefix: string): unknown {
  if (Array.isArray(obj)) return obj.map((i) => rewriteAbsoluteRefs(i, prefix));
  if (obj && typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (
        k === '$ref' &&
        typeof v === 'string' &&
        v.startsWith('#/') &&
        !v.startsWith('#/$defs/')
      ) {
        out[k] = `${prefix}${v.slice(1)}`;
      } else {
        out[k] = rewriteAbsoluteRefs(v, prefix);
      }
    }
    return out;
  }
  return obj;
}

/** 把用例 schema 包成工具参数的一个 `value` 属性 */
export function wrapSchemaAsParameterProperty(schema: unknown): unknown {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return schema;
  const s = schema as Record<string, any>;
  const wrapped: Record<string, any> = {
    type: 'object',
    required: ['value'],
    additionalProperties: false,
  };

  if (collectRefs(s).includes('#')) {
    const defs: Record<string, any> = { ...(s.$defs ?? {}) };
    let defName = '__case_schema';
    while (defName in defs) defName = `_${defName}`;
    const targetRef = `#/$defs/${defName}`;
    const rewritten = rewriteRootRefs(s, targetRef) as Record<string, any>;
    Object.assign(defs, rewritten.$defs ?? {});
    const rest: Record<string, any> = {};
    for (const [k, v] of Object.entries(rewritten)) {
      if (k !== '$defs' && k !== '$id') rest[k] = v;
    }
    defs[defName] = rest;
    wrapped.properties = { value: { $ref: targetRef } };
    wrapped.$defs = defs;
  } else {
    const valueSchema: Record<string, any> = {};
    for (const [k, v] of Object.entries(s)) {
      if (k !== '$defs' && k !== '$id') valueSchema[k] = v;
    }
    wrapped.properties = { value: rewriteAbsoluteRefs(valueSchema, '#/properties/value') };
    if (s.$defs) wrapped.$defs = s.$defs;
  }

  if (s.$id) wrapped.$id = s.$id;
  return wrapped;
}

function isPrimitiveType(t: unknown): boolean {
  if (typeof t === 'string') {
    return ['string', 'number', 'integer', 'boolean', 'null'].includes(t);
  }
  if (Array.isArray(t)) return t.some(isPrimitiveType);
  return false;
}

function hasNonRecursiveOption(obj: unknown): boolean {
  if (Array.isArray(obj)) return obj.some(hasNonRecursiveOption);
  if (obj && typeof obj === 'object') {
    const o = obj as Record<string, any>;
    if (isPrimitiveType(o.type)) return true;
    if (Array.isArray(o.anyOf) && o.anyOf.some(hasNonRecursiveOption)) return true;
    if (Array.isArray(o.oneOf) && o.oneOf.some(hasNonRecursiveOption)) return true;
    if (o.enum) return true;
    return Object.values(o).some(hasNonRecursiveOption);
  }
  return false;
}

/** 存在无法终止的递归 $ref（无逃生分支且递归属性为必填） */
export function hasRecursiveRefWithoutTermination(schema: unknown): boolean {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return false;
  const s = schema as Record<string, any>;
  const defs = s.$defs ?? {};
  for (const ref of collectRefs(s)) {
    if (!ref.startsWith('#/$defs/')) continue;
    const defName = ref.split('/').pop() as string;
    if (!(defName in defs)) continue;
    const defSchema = defs[defName];
    if (!collectRefs(defSchema).includes(ref)) continue;
    if (hasNonRecursiveOption(defSchema)) continue;
    const required = new Set<string>(defSchema.required ?? []);
    const props = defSchema.properties ?? {};
    for (const [propName, propSchema] of Object.entries<any>(props)) {
      if (collectRefs(propSchema).includes(ref) && required.has(propName)) return true;
    }
  }
  return false;
}

/** 解码器不友好的属性键（首尾空白 / 转义序列 / 必填空串键） */
export function hasExoticPropertyKeys(schema: unknown): boolean {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return false;
  const s = schema as Record<string, any>;
  const required: string[] = s.required ?? [];
  for (const key of Object.keys(s.properties ?? {})) {
    if (key !== key.trim()) return true;
    if (key === '' && required.includes('')) return true;
    if (['\\n', '\\t', '\\r', '\\b', '\\f'].some((seq) => key.includes(seq))) return true;
  }
  return false;
}

export function stripKeywordRecursive(obj: unknown, keyword: string): unknown {
  if (Array.isArray(obj)) return obj.map((i) => stripKeywordRecursive(i, keyword));
  if (obj && typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (k !== keyword) out[k] = stripKeywordRecursive(v, keyword);
    }
    return out;
  }
  return obj;
}

export function schemaTextHasToolKeyword(schema: unknown): boolean {
  const text = JSON.stringify(schema ?? '').toLowerCase();
  return TOOL_KEYWORDS.some((k) => text.includes(k));
}

export function schemaShape(schema: unknown): string {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
    return Array.isArray(schema) ? 'array' : typeof schema;
  }
  const s = schema as Record<string, any>;
  if (!Object.keys(s).length) return 'empty_parameter_schema';
  const t = s.type;
  if (Array.isArray(t)) return 'union_parameter_schema';
  if (typeof t === 'string') return `${t}_parameter_schema`;
  for (const kw of ['anyOf', 'oneOf', 'allOf']) {
    if (kw in s) return `${kw}_parameter_schema`;
  }
  if ('$ref' in s) return 'ref_parameter_schema';
  return 'schema_parameter_schema';
}

export interface ClassifiedCase {
  /** null 表示该用例不可运行 */
  schema: any | null;
  reason: string;
}

/** 与 KVV classify_case 等价：返回可发送的 tools[].function.parameters 与选择原因 */
export function classifyCase(schema: unknown): ClassifiedCase {
  if (hasNonFiniteNumber(schema)) {
    return { schema: null, reason: 'unsupported_by_transport: schema contains non-finite numeric value' };
  }
  if (schema && typeof schema === 'object' && !Array.isArray(schema)) {
    const s = schema as Record<string, any>;
    if (s.type === 'string' && typeof s.minLength === 'number' && s.minLength > 1000) {
      return { schema: null, reason: 'skipped_extreme_minlength_not_supported' };
    }
    if (hasExoticPropertyKeys(s)) return { schema: null, reason: 'skipped_exotic_property_keys' };
    if (hasRecursiveRefWithoutTermination(s)) return { schema: null, reason: 'skipped_recursive_ref' };
  }

  const hasToolKw = schemaTextHasToolKeyword(schema);
  const reason = hasToolKw
    ? 'explicit_tool_keyword'
    : isObjectParameterSchema(schema)
      ? 'object_parameter_schema'
      : schemaShape(schema);

  // default 会导致解码不稳定（kimi-k2.5 上偶发漏掉必填属性），统一剥离
  const wrapped = stripKeywordRecursive(wrapSchemaAsParameterProperty(schema), 'default');
  return { schema: wrapped, reason };
}

/* ------------------------------ 本地校验 ------------------------------ */

let ajvInstance: Ajv2020 | null = null;

function getAjv(): Ajv2020 {
  if (!ajvInstance) {
    // 与 python jsonschema Draft202012Validator 行为对齐：不做严格格式校验
    ajvInstance = new Ajv2020({
      strict: false,
      allErrors: true,
      validateFormats: false,
      verbose: false,
    });
  }
  return ajvInstance;
}

export interface ValidationOutcome {
  valid: boolean;
  message: string;
}

function describeError(err: ErrorObject): string {
  const path = err.instancePath || '(root)';
  return `${path} ${err.message ?? '不符合 schema'}`;
}

/** 用 Draft 2020-12 校验工具调用参数 */
export function validateArguments(schema: unknown, argsText: string | null): ValidationOutcome {
  if (argsText == null) return { valid: false, message: '工具调用缺少 arguments' };
  let instance: unknown;
  try {
    instance = JSON.parse(argsText);
  } catch (e) {
    return {
      valid: false,
      message: `arguments 不是合法 JSON：${(e as Error).message}；arguments=${argsText.slice(0, 300)}`,
    };
  }
  try {
    const ajv = getAjv();
    const validate = ajv.compile(schema as object);
    if (validate(instance)) return { valid: true, message: 'arguments 符合 schema' };
    const errs = (validate.errors ?? []).slice(0, 3).map(describeError).join('；');
    return {
      valid: false,
      message: `arguments 不符合 schema：${errs}；arguments=${argsText.slice(0, 300)}`,
    };
  } catch (e) {
    return { valid: false, message: `本地校验器拒绝了该 schema：${(e as Error).message}` };
  }
}
