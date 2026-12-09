// 供应商接入验收页：套件选择、参数、效果验收对照表、实时结果

import { useMemo } from 'react';
import { ClipboardCheck, Play, Square } from 'lucide-react';
import { ACC_SUITES, accGate, accuracyVerdict } from '../acceptance/suites';
import type { AccCheck, AccParams, AccuracyRow, AccStatus, AccSuiteResult } from '../acceptance/suites';
import { fmtDuration } from '../lib/stats';
import { useT } from '../i18n';
import { Badge, Button, Card, Field, inputCls, SectionTitle } from './ui';

const STATUS_META: Record<AccStatus, { label: string; tone: 'green' | 'red' | 'slate' | 'amber' | 'sky' }> = {
  pass: { label: 'PASS', tone: 'green' },
  fail: { label: 'FAIL', tone: 'red' },
  skip: { label: 'SKIP', tone: 'slate' },
  manual: { label: 'MANUAL', tone: 'amber' },
  infra_error: { label: 'INFRA', tone: 'sky' },
};

export function AcceptanceTab({
  params,
  onParams,
  selected,
  onSelected,
  running,
  progress,
  suites,
  accuracyRows,
  onAccuracyRows,
  tolerancePct,
  onTolerancePct,
  onRun,
  onStop,
}: {
  params: AccParams;
  onParams: (p: AccParams) => void;
  selected: string[];
  onSelected: (ids: string[]) => void;
  running: boolean;
  progress: { done: number; total: number; label: string };
  suites: AccSuiteResult[];
  accuracyRows: AccuracyRow[];
  onAccuracyRows: (rows: AccuracyRow[]) => void;
  tolerancePct: number;
  onTolerancePct: (v: number) => void;
  onRun: () => void;
  onStop: () => void;
}) {
  const { t } = useT();
  const estimate = useMemo(
    () => ACC_SUITES.filter((s) => selected.includes(s.id)).reduce((a, s) => a + s.estimate(params), 0),
    [params, selected],
  );
  const gate = useMemo(() => (suites.length ? accGate(suites) : null), [suites]);
  const verdicts = useMemo(() => accuracyVerdict(accuracyRows, tolerancePct), [accuracyRows, tolerancePct]);
  const accSummary = useMemo(() => {
    const done = verdicts.filter((v) => v.pass !== null);
    return {
      filled: done.length,
      passed: done.filter((v) => v.pass).length,
    };
  }, [verdicts]);

  const set = <K extends keyof AccParams>(key: K, value: AccParams[K]) =>
    onParams({ ...params, [key]: value });
  const toggle = (id: string) =>
    onSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const setRow = (dataset: string, key: 'official' | 'vendor', raw: string) => {
    const v = raw.trim() === '' ? null : Number(raw);
    onAccuracyRows(
      accuracyRows.map((r) =>
        r.dataset === dataset ? { ...r, [key]: raw.trim() === '' ? null : Number.isFinite(v) ? v : r[key] } : r,
      ),
    );
  };

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle
          title={t('acc.title')}
          desc={t('acc.subtitle')}
        />
        <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-xs leading-5 text-indigo-800">
          <b>{t('acc.stdTitle')}</b>{t('acc.stdBody')} {t('acc.stdSemantics')} <b>{t('acc.stdManual')}</b>
        </div>
      </Card>

      <Card>
        <SectionTitle
          title={t('acc.suites')}
          desc={t('acc.suitesDesc')}
          right={
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => onSelected(ACC_SUITES.map((s) => s.id))} disabled={running}>
                {t('perf.selectAll')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onSelected([])} disabled={running}>
                {t('perf.clearAll')}
              </Button>
            </div>
          }
        />
        <div className="grid gap-2.5 md:grid-cols-2">
          {ACC_SUITES.map((s) => {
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
                    <span className="text-sm font-medium text-slate-800">{t(`accSuite.${s.id}.name`)}</span>
                    <Badge tone={on ? 'indigo' : 'slate'}>{t('kvv.requestCount', { n: s.estimate(params) })}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs leading-5 text-slate-500">{t(`accSuite.${s.id}.desc`)}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">{t('acc.requirement', { req: t(`accSuite.${s.id}.req`) })}</p>
                </div>
              </label>
            );
          })}
        </div>
      </Card>

      <Card>
        <SectionTitle title={t('acc.params')} desc={t('acc.estTotal', { n: estimate })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label={t('acc.thinkingStyle')}
            hint={t('acc.thinkingStyleHint')}
          >
            <select
              className={inputCls}
              disabled={running}
              value={params.thinkingStyle}
              onChange={(e) => set('thinkingStyle', e.target.value as AccParams['thinkingStyle'])}
            >
              <option value="auto">{t('acc.thinkingAuto')}</option>
              <option value="standard">standard（reasoning_effort）</option>
              <option value="kimi">{t('acc.thinkingKimi')}</option>
            </select>
          </Field>
          <Field label={t('acc.imageSize')} hint={t('acc.imageSizeHint')}>
            <input
              className={inputCls}
              type="number"
              min={512}
              max={4096}
              step={512}
              disabled={running}
              value={params.oversizeImagePx}
              onChange={(e) => set('oversizeImagePx', Math.max(512, Math.min(4096, Number(e.target.value))))}
            />
          </Field>
        </div>
        <div className="mt-3">
          <Field
            label={t('acc.webSearch')}
            hint={t('acc.webSearchHint')}
          >
            <textarea
              className={`${inputCls} h-16 font-mono text-xs`}
              value={params.webSearchBody}
              placeholder="{}"
              disabled={running}
              onChange={(e) => set('webSearchBody', e.target.value)}
            />
          </Field>
        </div>

        <div className="mt-4 flex items-center gap-3">
          {running ? (
            <Button variant="danger" onClick={onStop}>
              <Square className="h-4 w-4" /> {t('acc.stop')}
            </Button>
          ) : (
            <Button onClick={onRun} disabled={!selected.length}>
              <Play className="h-4 w-4" /> {t('acc.start')}
            </Button>
          )}
          {!selected.length && <span className="text-xs text-slate-400">{t('acc.needSelect')}</span>}
          {running && (
            <span className="text-xs text-slate-500">
              {progress.label
                ? `${progress.label}（${progress.done}/${progress.total}）`
                : t('acc.running', { done: progress.done, total: progress.total })}
            </span>
          )}
        </div>
      </Card>

      <Card>
        <SectionTitle
          title={t('acc.accuracyTitle')}
          desc={t('acc.accuracyDesc', { pct: tolerancePct })}
          right={
            <Badge tone={accSummary.filled === verdicts.length && accSummary.passed === accSummary.filled ? 'green' : 'amber'}>
              {t('acc.accuracySummary', { filled: accSummary.filled, total: verdicts.length, passed: accSummary.passed })}
            </Badge>
          }
        />
        <div className="mb-3 flex items-center gap-2">
          <span className="text-xs text-slate-500">{t('acc.tolerance')}</span>
          <input
            className={`${inputCls} w-20`}
            type="number"
            min={1}
            max={10}
            step={0.5}
            value={tolerancePct}
            onChange={(e) => onTolerancePct(Math.max(1, Math.min(10, Number(e.target.value))))}
          />
          <span className="text-xs text-slate-500">{t('acc.toleranceRange')}</span>
        </div>
        <div className="overflow-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-2.5 py-2 text-left font-medium">{t('acc.colDataset')}</th>
                <th className="w-28 px-2.5 py-2 text-left font-medium">{t('acc.colOfficial')}</th>
                <th className="w-28 px-2.5 py-2 text-left font-medium">{t('acc.colVendor')}</th>
                <th className="w-20 px-2.5 py-2 text-left font-medium">{t('acc.colDiff')}</th>
                <th className="w-20 px-2.5 py-2 text-left font-medium">{t('acc.colVerdict')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {verdicts.map((v) => (
                <tr key={v.dataset} className="hover:bg-slate-50/80">
                  <td className="px-2.5 py-1.5 text-slate-700">{v.dataset}</td>
                  <td className="px-2.5 py-1.5">
                    <input
                      className="w-full rounded border border-slate-200 px-1.5 py-0.5 text-xs outline-none focus:border-indigo-500"
                      type="number"
                      step="0.01"
                      placeholder="—"
                      value={v.official ?? ''}
                      onChange={(e) => setRow(v.dataset, 'official', e.target.value)}
                    />
                  </td>
                  <td className="px-2.5 py-1.5">
                    <input
                      className="w-full rounded border border-slate-200 px-1.5 py-0.5 text-xs outline-none focus:border-indigo-500"
                      type="number"
                      step="0.01"
                      placeholder="—"
                      value={v.vendor ?? ''}
                      onChange={(e) => setRow(v.dataset, 'vendor', e.target.value)}
                    />
                  </td>
                  <td className="px-2.5 py-1.5 text-slate-500">{v.diff == null ? '—' : `±${v.diff}%`}</td>
                  <td className="px-2.5 py-1.5">
                    {v.pass == null ? (
                      <Badge tone="slate">{t('acc.verdictPending')}</Badge>
                    ) : v.pass ? (
                      <Badge tone="green">{t('acc.verdictPass')}</Badge>
                    ) : (
                      <Badge tone="red">{t('acc.verdictFail')}</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] leading-4 text-slate-400">
          {t('acc.accuracyNote')}
        </p>
      </Card>

      {gate && (
        <Card>
          <SectionTitle title={t('acc.gate')} desc={t('acc.gateDesc')} />
          <div
            className={`rounded-lg border p-3 ${
              gate.passed
                ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
                : 'border-rose-200 bg-rose-50/60 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ClipboardCheck className="h-4 w-4" />
              {gate.passed ? t('acc.gatePass') : t('acc.gateFail')}
            </div>
            <p className="mt-1 text-xs leading-5">{gate.reason}。</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {(['pass', 'fail', 'skip', 'manual', 'infra_error'] as AccStatus[]).map((k) => (
                <span key={k} className="rounded bg-white/70 px-2 py-0.5">
                  {STATUS_META[k].label} {gate.totals[k]}
                </span>
              ))}
            </div>
          </div>
        </Card>
      )}

      {suites.map((s) => (
        <Card key={s.id}>
          <SectionTitle
            title={t(`accSuite.${s.id}.name`)}
            desc={t(`accSuite.${s.id}.desc`)}
            right={
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">{fmtDuration(s.durationMs)}</span>
                {(['pass', 'fail', 'skip', 'manual', 'infra_error'] as AccStatus[])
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
                  <th className="px-2.5 py-2 text-left font-medium">{t('acc.colStatus')}</th>
                  <th className="px-2.5 py-2 text-left font-medium">{t('acc.colCase')}</th>
                  <th className="px-2.5 py-2 text-left font-medium">{t('acc.colExpect')}</th>
                  <th className="px-2.5 py-2 text-left font-medium">{t('acc.colActual')}</th>
                  <th className="px-2.5 py-2 text-left font-medium">{t('acc.colNote')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {s.checks.map((c: AccCheck) => (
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
                    <td className="max-w-80 truncate px-2.5 py-1.5 text-slate-600" title={c.detail}>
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
