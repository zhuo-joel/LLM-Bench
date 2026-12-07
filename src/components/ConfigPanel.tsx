// 左侧：被测模型端点配置

import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Plug,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { Button, Field, inputCls, Toggle } from './ui';
import { PRESETS } from '../lib/storage';
import type { EndpointConfig } from '../types';

export interface ConnState {
  status: 'idle' | 'testing' | 'ok' | 'error';
  message: string;
  latencyMs?: number;
}

export function ConfigPanel({
  cfg,
  onChange,
  persistKey,
  onPersistKey,
  conn,
  onTest,
  models,
  onFetchModels,
  fetchingModels,
  disabled,
}: {
  cfg: EndpointConfig;
  onChange: (next: EndpointConfig) => void;
  persistKey: boolean;
  onPersistKey: (v: boolean) => void;
  conn: ConnState;
  onTest: () => void;
  models: string[];
  onFetchModels: () => void;
  fetchingModels: boolean;
  disabled: boolean;
}) {
  const [showKey, setShowKey] = useState(false);
  const [openAdv, setOpenAdv] = useState(false);
  const set = <K extends keyof EndpointConfig>(key: K, value: EndpointConfig[K]) =>
    onChange({ ...cfg, [key]: value });

  const presetValue = PRESETS.findIndex(
    (p) => p.baseUrl === cfg.baseUrl && p.format === cfg.format,
  );

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 px-4 py-3">
        <div className="text-sm font-semibold text-slate-800">被测模型</div>
        <div className="text-[11px] text-slate-400">填写接口地址、密钥与模型 ID 即可开始评测</div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <Field label="常用服务商">
          <select
            className={inputCls}
            value={presetValue}
            disabled={disabled}
            onChange={(e) => {
              const p = PRESETS[Number(e.target.value)];
              if (p) onChange({ ...cfg, baseUrl: p.baseUrl, model: p.model, format: p.format });
            }}
          >
            <option value={-1}>自定义</option>
            {PRESETS.map((p, i) => (
              <option key={p.label} value={i}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="接口地址（Base URL）" hint="可填 https://xxx/v1，或直接粘贴完整的 chat/completions 地址">
          <input
            className={inputCls}
            value={cfg.baseUrl}
            disabled={disabled}
            placeholder="https://api.openai.com/v1"
            onChange={(e) => set('baseUrl', e.target.value)}
          />
        </Field>

        <Field label="API Key">
          <div className="relative">
            <input
              className={`${inputCls} pr-9`}
              type={showKey ? 'text' : 'password'}
              value={cfg.apiKey}
              disabled={disabled}
              placeholder="sk-..."
              autoComplete="off"
              onChange={(e) => set('apiKey', e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              title={showKey ? '隐藏' : '显示'}
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <Field label="模型 ID">
          <div className="flex gap-1.5">
            <input
              className={inputCls}
              list="model-options"
              value={cfg.model}
              disabled={disabled}
              placeholder="gpt-4o-mini"
              onChange={(e) => set('model', e.target.value)}
            />
            <datalist id="model-options">
              {models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
            <Button
              variant="secondary"
              size="sm"
              onClick={onFetchModels}
              disabled={disabled || fetchingModels}
              title="从 /models 接口拉取可用模型"
            >
              {fetchingModels ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </Field>

        <Field label="接口格式">
          <select
            className={inputCls}
            value={cfg.format}
            disabled={disabled}
            onChange={(e) => set('format', e.target.value as EndpointConfig['format'])}
          >
            <option value="openai">OpenAI 兼容（/chat/completions）</option>
            <option value="anthropic">Anthropic Messages（/messages）</option>
          </select>
        </Field>

        <div className="flex gap-2 pt-1">
          <Button onClick={onTest} disabled={disabled || conn.status === 'testing'} className="flex-1">
            {conn.status === 'testing' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> 测试中
              </>
            ) : (
              <>
                <Plug className="h-4 w-4" /> 测试连接
              </>
            )}
          </Button>
        </div>

        {conn.status !== 'idle' && (
          <div
            className={`flex gap-2 rounded-lg border px-3 py-2 text-xs leading-5 ${
              conn.status === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : conn.status === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            {conn.status === 'ok' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : conn.status === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
            )}
            <span className="break-all">
              {conn.message}
              {conn.latencyMs != null ? `（${Math.round(conn.latencyMs)} ms）` : ''}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpenAdv((v) => !v)}
          className="flex w-full items-center gap-1 pt-2 text-xs font-medium text-slate-500 hover:text-slate-700 cursor-pointer"
        >
          {openAdv ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          高级设置
        </button>

        {openAdv && (
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="grid grid-cols-2 gap-2">
              <Field label="温度 temperature">
                <input
                  className={inputCls}
                  type="number"
                  step="0.1"
                  min="0"
                  max="2"
                  value={cfg.temperature}
                  onChange={(e) => set('temperature', Number(e.target.value))}
                />
              </Field>
              <Field label="最大输出 tokens">
                <input
                  className={inputCls}
                  type="number"
                  min="1"
                  value={cfg.maxTokens}
                  onChange={(e) => set('maxTokens', Math.max(1, Number(e.target.value)))}
                />
              </Field>
            </div>

            <Field label="单请求超时（毫秒）">
              <input
                className={inputCls}
                type="number"
                min="1000"
                step="1000"
                value={cfg.timeoutMs}
                onChange={(e) => set('timeoutMs', Math.max(1000, Number(e.target.value)))}
              />
            </Field>

            <Toggle
              checked={cfg.stream}
              onChange={(v) => set('stream', v)}
              label="性能测试使用流式请求"
              hint="用于测量首 token 延迟（TTFT）"
            />
            <Toggle
              checked={cfg.reasoningMode}
              onChange={(v) => set('reasoningMode', v)}
              label="推理模型模式"
              hint="使用 max_completion_tokens，且不传 temperature（适配 o1 / gpt-5 等）"
            />

            <Field label="额外请求头（JSON）" hint='例如 {"HTTP-Referer":"https://example.com"}'>
              <textarea
                className={`${inputCls} h-16 font-mono text-xs`}
                value={cfg.extraHeaders}
                placeholder="{}"
                onChange={(e) => set('extraHeaders', e.target.value)}
              />
            </Field>

            <Toggle
              checked={cfg.useProxy}
              onChange={(v) => set('useProxy', v)}
              label="通过本地代理转发"
              hint="浏览器跨域被拦截时使用，需先运行 npm run proxy"
            />
            {cfg.useProxy && (
              <Field label="代理地址">
                <input
                  className={inputCls}
                  value={cfg.proxyUrl}
                  onChange={(e) => set('proxyUrl', e.target.value)}
                />
              </Field>
            )}

            <Toggle
              checked={persistKey}
              onChange={onPersistKey}
              label="在本机记住 API Key"
              hint="仅保存在当前浏览器 localStorage，不会上传"
            />
          </div>
        )}
      </div>
    </div>
  );
}
