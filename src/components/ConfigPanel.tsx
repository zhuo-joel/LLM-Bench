// 左侧：被测模型端点配置

import { useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Plug,
  RefreshCw,
  RotateCcw,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { Button, Field, inputCls, Toggle } from './ui';
import { PRESETS } from '../lib/storage';
import { downloadFile } from '../lib/exportReport';
import { exportStandard, importStandard } from '../lib/standard';
import type { ScoreStandard } from '../lib/standard';
import { useT } from '../i18n';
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
  standard,
  onStandard,
  onResetStandard,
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
  standard: ScoreStandard;
  onStandard: (s: ScoreStandard) => void;
  onResetStandard: () => ScoreStandard;
}) {
  const { t } = useT();
  const [showKey, setShowKey] = useState(false);
  const [openAdv, setOpenAdv] = useState(false);
  const [openStd, setOpenStd] = useState(false);
  const [stdMsg, setStdMsg] = useState('');
  const [openModels, setOpenModels] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof EndpointConfig>(key: K, value: EndpointConfig[K]) =>
    onChange({ ...cfg, [key]: value });

  const presetValue = PRESETS.findIndex(
    (p) => p.baseUrl === cfg.baseUrl && p.format === cfg.format,
  );

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 px-4 py-3">
        <div className="text-sm font-semibold text-slate-800">{t('cfg.title')}</div>
        <div className="text-[11px] text-slate-400">{t('cfg.subtitle')}</div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <Field label={t('cfg.presets')}>
          <select
            className={inputCls}
            value={presetValue}
            disabled={disabled}
            onChange={(e) => {
              const p = PRESETS[Number(e.target.value)];
              if (p) onChange({ ...cfg, baseUrl: p.baseUrl, model: p.model, format: p.format });
            }}
          >
            <option value={-1}>{t('cfg.custom')}</option>
            {PRESETS.map((p, i) => (
              <option key={p.label} value={i}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label={t('cfg.baseUrl')} hint={t('cfg.baseUrlHint')}>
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
              title={showKey ? t('action.hide') : t('action.show')}
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <Field label={t('cfg.modelId')}>
          <div className="flex gap-1.5">
            <div className="relative min-w-0 flex-1">
              <input
                className={`${inputCls} ${models.length ? 'pr-8' : ''}`}
                value={cfg.model}
                disabled={disabled}
                placeholder="gpt-4o-mini"
                onChange={(e) => set('model', e.target.value)}
              />
              {models.length > 0 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setOpenModels((v) => !v)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                  title={t('cfg.modelPicked')}
                >
                  <ChevronDown className={`h-4 w-4 transition-transform ${openModels ? 'rotate-180' : ''}`} />
                </button>
              )}
              {openModels && models.length > 0 && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setOpenModels(false)} />
                  <div className="absolute inset-x-0 top-full z-50 mt-1 max-h-56 overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                    {models.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          set('model', m);
                          setOpenModels(false);
                        }}
                        className={`block w-full px-3 py-1.5 text-left text-xs cursor-pointer hover:bg-indigo-50 ${
                          m === cfg.model ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-700'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={onFetchModels}
              disabled={disabled || fetchingModels}
              title={t('cfg.fetchModels')}
            >
              {fetchingModels ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </Field>

        <Field label={t('cfg.format')}>
          <select
            className={inputCls}
            value={cfg.format}
            disabled={disabled}
            onChange={(e) => set('format', e.target.value as EndpointConfig['format'])}
          >
            <option value="openai">{t('cfg.formatOpenai')}</option>
            <option value="anthropic">Anthropic Messages（/messages）</option>
          </select>
        </Field>

        <div className="flex gap-2 pt-1">
          <Button onClick={onTest} disabled={disabled || conn.status === 'testing'} className="flex-1">
            {conn.status === 'testing' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> {t('action.testing')}
              </>
            ) : (
              <>
                <Plug className="h-4 w-4" /> {t('action.testConn')}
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
          {t('cfg.advanced')}
        </button>

        {openAdv && (
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('cfg.temperature')}>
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
              <Field label={t('cfg.maxTokens')}>
                <input
                  className={inputCls}
                  type="number"
                  min="1"
                  value={cfg.maxTokens}
                  onChange={(e) => set('maxTokens', Math.max(1, Number(e.target.value)))}
                />
              </Field>
            </div>

            <Field label={t('cfg.timeout')}>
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
              label={t('cfg.stream')}
              hint={t('cfg.streamHint')}
            />
            <Toggle
              checked={cfg.reasoningMode}
              onChange={(v) => set('reasoningMode', v)}
              label={t('cfg.reasoningMode')}
              hint={t('cfg.reasoningModeHint')}
            />

            <Field
              label={t('cfg.thinkingStyle')}
              hint={t('cfg.thinkingStyleHint')}
            >
              <select
                className={inputCls}
                disabled={disabled}
                value={cfg.thinkingStyle}
                onChange={(e) => set('thinkingStyle', e.target.value as EndpointConfig['thinkingStyle'])}
              >
                <option value="none">{t('cfg.thinkingNone')}</option>
                <option value="standard">standard（reasoning_effort）</option>
                <option value="kimi">{t('cfg.thinkingKimi')}</option>
                <option value="template_kwargs">template_kwargs（chat_template_kwargs）</option>
              </select>
            </Field>
            {cfg.thinkingStyle !== 'none' && (
              <Toggle
                checked={cfg.thinkingDefault}
                onChange={(v) => set('thinkingDefault', v)}
                label={t('cfg.thinkingOn')}
                hint={t('cfg.thinkingOnHint')}
              />
            )}

            <Field label={t('cfg.extraHeaders')} hint='e.g. {"HTTP-Referer":"https://example.com"}'>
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
              label={t('cfg.useProxy')}
              hint={t('cfg.useProxyHint')}
            />
            {cfg.useProxy && (
              <Field label={t('cfg.proxyUrl')}>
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
              label={t('cfg.persistKey')}
              hint={t('cfg.persistKeyHint')}
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpenStd((v) => !v)}
          className="flex w-full items-center gap-1 pt-2 text-xs font-medium text-slate-500 hover:text-slate-700 cursor-pointer"
        >
          {openStd ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          {t('std.title')}
        </button>

        {openStd && (
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] leading-4 text-slate-500">
              {t('std.currentVersion')} <span className="font-mono text-slate-700">{standard.version}</span>.{' '}
              {t('std.desc')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  downloadFile(
                    `llm-bench-standard-${standard.version.replace(/[^\w.-]+/g, '_')}.json`,
                    exportStandard(standard),
                    'application/json',
                  );
                }}
              >
                <Download className="h-3.5 w-3.5" /> {t('action.export')}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" /> {t('action.import')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onStandard(onResetStandard());
                  setStdMsg(t('std.resetDone'));
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> {t('action.resetDefault')}
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                f.text().then((text) => {
                  const s = importStandard(text);
                  if (s) {
                    onStandard(s);
                    setStdMsg(t('std.importDone', { version: s.version }));
                  } else {
                    setStdMsg(t('std.importFail'));
                  }
                });
              }}
            />
            {stdMsg && <div className="text-[11px] text-indigo-600">{stdMsg}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
