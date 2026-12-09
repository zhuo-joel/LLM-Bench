// KVV 契约预检页：套件选择、参数、实时结果

import { useMemo } from 'react';
import { ExternalLink, Play, ShieldCheck, Square } from 'lucide-react';
import { KVV_SUITES, kvvGate } from '../kvv/suites';
import type { KvvCheck, KvvParams, KvvStatus, KvvSuiteResult } from '../kvv/suites';
import { KVV_BLOG_URL, KVV_REPO_URL } from '../kvv/data';
import { fmtDuration } from '../lib/stats';
import { useT } from '../i18n';
import { Badge, Button, Card, Field, inputCls, SectionTitle, Toggle } from './ui';

const STATUS_META: Record<KvvStatus, { label: string; tone: 'green' | 'red' | 'slate' | 'amber' | 'sky' }> = {
  pass: { label: 'PASS', tone: 'green' },
  fail: { label: 'FAIL', tone: 'red' },
  skip: { label: 'SKIP', tone: 'slate' },
  blocked: { label: 'BLOCKED', tone: 'amber' },
  infra_error: { label: 'INFRA', tone: 'sky' },
};

export function KvvTab({
  params,
  onParams,
  selected,
  onSelected,
  running,
  progress,
  suites,
  onRun,
  onStop,
}: {
  params: KvvParams;
  onParams: (p: KvvParams) => void;
  selected: string[];
  onSelected: (ids: string[]) => void;
  running: boolean;
  progress: { done: number; total: number; label: string };
  suites: KvvSuiteResult[];
  onRun: () => void;
  onStop: () => void;
}) {
  const { t } = useT();
  const estimate = useMemo(
    () =>
      KVV_SUITES.filter((s) => selected.includes(s.id)).reduce((a, s) => a + s.estimate(params), 0),
    [params, selected],
  );
  const gate = useMemo(() => (suites.length ? kvvGate(suites) : null), [suites]);
  const set = <K extends keyof KvvParams>(key: K, value: KvvParams[K]) =>
    onParams({ ...params, [key]: value });
  const toggle = (id: string) =>
    onSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle
          title={t('kvv.title')}
          desc={t('kvv.subtitle')}
          right={
            <a
              href={KVV_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline"
            >
              {t('kvv.officialRepo')} <ExternalLink className="h-3 w-3" />
            </a>
          }
        />
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs leading-5 text-amber-800">
          <b>{t('kvv.whyTitle')}</b>{t('kvv.whyBody')}
          <a
            href={KVV_BLOG_URL}
            target="_blank"
            rel="noreferrer"
            className="ml-1 underline hover:text-amber-900"
          >
            {t('kvv.officialNote')}
          </a>
        </div>
      </Card>

      <Card>
        <SectionTitle
          title={t('kvv.suites')}
          desc={t('kvv.suitesDesc')}
          right={
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSelected(KVV_SUITES.map((s) => s.id))}
                disabled={running}
              >
                {t('perf.selectAll')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onSelected([])} disabled={running}>
                {t('perf.clearAll')}
              </Button>
            </div>
          }
        />
        <div className="grid gap-2.5 md:grid-cols-2">
          {KVV_SUITES.map((s) => {
            const on = selected.includes(s.id);
            return (
              <label
                key={s.id}
                className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition ${
                  on ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200 hover:bg-slate-50'
                } ${running ? 'pointer-events-none opacity-60' : ''}`}
              >
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-indigo-600"
                  checked={on}
                  onChange={() => toggle(s.id)}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-slate-800">{t(`kvvSuite.${s.id}.name`)}</span>
                    <Badge tone={on ? 'indigo' : 'slate'}>{t('kvv.requestCount', { n: s.estimate(params) })}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs leading-5 text-slate-500">{t(`kvvSuite.${s.id}.desc`)}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">{s.source}</p>
                </div>
              </label>
            );
          })}
        </div>
      </Card>

      <Card>
        <SectionTitle title={t('kvv.params')} desc={t('kvv.estTotal', { n: estimate })} />

        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label={t('kvv.thinkMode')}
            hint={params.thinkMode === 'kimi' ? t('kvv.thinkModeKimi') : t('kvv.thinkModeOs')}
          >
            <select
              className={inputCls}
              disabled={running}
              value={params.thinkMode}
              onChange={(e) => set('thinkMode', e.target.value as KvvParams['thinkMode'])}
            >
              <option value="kimi">{t('kvv.thinkModeKimiOpt')}</option>
              <option value="opensource">{t('kvv.thinkModeOsOpt')}</option>
            </select>
          </Field>
          <Field
            label={t('kvv.tokenParam')}
            hint={t('kvv.tokenParamHint')}
          >
            <select
              className={inputCls}
              disabled={running}
              value={params.tokenParam}
              onChange={(e) => set('tokenParam', e.target.value as KvvParams['tokenParam'])}
            >
              <option value="max_tokens">max_tokens</option>
              <option value="max_completion_tokens">max_completion_tokens</option>
            </select>
          </Field>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Toggle
            checked={params.enableThinkingEffort}
            onChange={(v) => set('enableThinkingEffort', v)}
            label={t('kvv.enableEffort')}
            hint={t('kvv.enableEffortHint')}
          />
          <Toggle
            checked={params.featuresNegative}
            onChange={(v) => set('featuresNegative', v)}
            label={t('kvv.negative')}
            hint={t('kvv.negativeHint')}
          />
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title={t('kvv.schemaTitle')}
            desc={t('kvv.schemaDesc')}
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={t('kvv.schemaMaxCases')} hint={t('kvv.schemaMaxCasesHint')}>
              <input
                className={inputCls}
                type="number"
                min={1}
                max={221}
                disabled={running}
                value={params.schemaMaxCases}
                onChange={(e) => set('schemaMaxCases', Math.max(1, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('kvv.schemaMaxTokens')}>
              <input
                className={inputCls}
                type="number"
                min={256}
                max={8192}
                step={256}
                disabled={running}
                value={params.schemaMaxTokens}
                onChange={(e) => set('schemaMaxTokens', Math.max(256, Number(e.target.value)))}
              />
            </Field>
            <div className="space-y-1">
              <Toggle
                checked={params.schemaBothModes}
                onChange={(v) => set('schemaBothModes', v)}
                label={t('kvv.bothModes')}
                hint={t('kvv.bothModesHint')}
              />
              <Toggle
                checked={params.schemaThinking}
                onChange={(v) => set('schemaThinking', v)}
                label={t('kvv.schemaThinking')}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title={t('kvv.tokenTitle')}
            desc={t('kvv.tokenDesc')}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('kvv.tokenMaxCases')} hint={t('kvv.tokenMaxCasesHint')}>
              <input
                className={inputCls}
                type="number"
                min={1}
                max={72}
                disabled={running}
                value={params.tokenMaxCases}
                onChange={(e) => set('tokenMaxCases', Math.max(1, Number(e.target.value)))}
              />
            </Field>
            <div className="pt-5">
              <Toggle
                checked={params.tokenIncludeVision}
                onChange={(v) => set('tokenIncludeVision', v)}
                label={t('kvv.tokenVision')}
                hint={t('kvv.tokenVisionHint')}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          {running ? (
            <Button variant="danger" onClick={onStop}>
              <Square className="h-4 w-4" /> {t('kvv.stop')}
            </Button>
          ) : (
            <Button onClick={onRun} disabled={!selected.length}>
              <Play className="h-4 w-4" /> {t('kvv.start')}
            </Button>
          )}
          {!selected.length && <span className="text-xs text-slate-400">{t('kvv.needSelect')}</span>}
          {running && (
            <span className="text-xs text-slate-500">
              {progress.label
                ? `${progress.label}（${progress.done}/${progress.total}）`
                : t('kvv.running', { done: progress.done, total: progress.total })}
            </span>
          )}
        </div>
      </Card>

      {gate && (
        <Card>
          <SectionTitle title={t('kvv.gate')} desc={t('kvv.gateDesc')} />
          <div
            className={`rounded-lg border p-3 ${
              gate.passed
                ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
                : 'border-rose-200 bg-rose-50/60 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4" />
              {gate.passed ? t('kvv.gatePass') : t('kvv.gateFail')}
            </div>
            <p className="mt-1 text-xs leading-5">{gate.reason}。</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {(['pass', 'fail', 'skip', 'blocked', 'infra_error'] as KvvStatus[]).map((k) => (
                <span key={k} className="rounded bg-white/70 px-2 py-0.5">
                  {STATUS_META[k].label} {gate.totals[k]}
                </span>
              ))}
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-4 text-slate-400">
            {t('kvv.statusSemantics')}
          </p>
        </Card>
      )}

      {suites.map((s) => (
        <Card key={s.id}>
          <SectionTitle
            title={t(`kvvSuite.${s.id}.name`)}
            desc={t(`kvvSuite.${s.id}.desc`)}
            right={
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">{fmtDuration(s.durationMs)}</span>
                {(['pass', 'fail', 'skip', 'blocked', 'infra_error'] as KvvStatus[])
                  .filter((k) => s.counts[k] > 0)
                  .map((k) => (
                    <Badge key={k} tone={STATUS_META[k].tone}>
                      {STATUS_META[k].label} {s.counts[k]}
                    </Badge>
                  ))}
              </div>
            }
          />
          <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-2.5 py-2 text-left font-medium">{t('kvv.colStatus')}</th>
                  <th className="px-2.5 py-2 text-left font-medium">{t('kvv.colCase')}</th>
                  <th className="px-2.5 py-2 text-left font-medium">{t('kvv.colExpect')}</th>
                  <th className="px-2.5 py-2 text-left font-medium">{t('kvv.colActual')}</th>
                  <th className="px-2.5 py-2 text-left font-medium">{t('kvv.colNote')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {s.checks.map((c: KvvCheck) => (
                  <tr key={c.id} className="hover:bg-slate-50/80">
                    <td className="px-2.5 py-1.5">
                      <Badge tone={STATUS_META[c.status].tone}>{STATUS_META[c.status].label}</Badge>
                    </td>
                    <td className="max-w-48 truncate px-2.5 py-1.5 text-slate-700" title={c.name}>
                      {c.name}
                    </td>
                    <td className="max-w-40 truncate px-2.5 py-1.5 text-slate-500" title={c.expect}>
                      {c.expect ?? ''}
                    </td>
                    <td className="max-w-40 truncate px-2.5 py-1.5 text-slate-500" title={c.got}>
                      {c.got ?? ''}
                    </td>
                    <td
                      className="max-w-80 truncate px-2.5 py-1.5 text-slate-600"
                      title={c.detail}
                    >
                      {c.detail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {s.notes.length > 0 && (
            <ul className="mt-2 space-y-1 text-[11px] leading-4 text-slate-400">
              {s.notes.map((n, i) => (
                <li key={i}>· {n}</li>
              ))}
            </ul>
          )}
        </Card>
      ))}
    </div>
  );
}
