// 性能测试页：套件选择、参数、实时结果

import { useMemo } from 'react';
import { Activity, Play, Square } from 'lucide-react';
import { LOAD_PROFILES, PERF_SUITES, totalEstimatedRequests } from '../engine/perfSuites';
import { summarizeRecords, fmtMs, fmtNum, fmtPct, fmtRate } from '../lib/stats';
import type { PerfParams, RequestRecord } from '../types';
import { Badge, Button, Card, Field, inputCls, ProgressBar, SectionTitle, Toggle } from './ui';
import { useT } from '../i18n';

function parseList(text: string): number[] {
  return text
    .split(/[,，\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
}

export function PerfTab({
  params,
  onParams,
  selected,
  onSelected,
  running,
  progress,
  records,
  onRun,
  onStop,
}: {
  params: PerfParams;
  onParams: (p: PerfParams) => void;
  selected: string[];
  onSelected: (ids: string[]) => void;
  running: boolean;
  progress: { done: number; total: number; label: string };
  records: RequestRecord[];
  onRun: () => void;
  onStop: () => void;
}) {
  const { t } = useT();
  const estimate = useMemo(() => totalEstimatedRequests(params, selected), [params, selected]);
  const live = useMemo(() => summarizeRecords(records), [records]);
  const recent = useMemo(() => records.slice(-40).reverse(), [records]);
  const set = <K extends keyof PerfParams>(key: K, value: PerfParams[K]) =>
    onParams({ ...params, [key]: value });

  const toggle = (id: string) => {
    onSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  };

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle
          title={t('perf.suites')}
          desc={t('perf.suitesDesc')}
          right={
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => onSelected(PERF_SUITES.map((s) => s.id))} disabled={running}>
                {t('perf.selectAll')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onSelected([])} disabled={running}>
                {t('perf.clearAll')}
              </Button>
            </div>
          }
        />
        <div className="grid gap-2.5 md:grid-cols-2">
          {PERF_SUITES.map((s) => {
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
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-800">{t(`suite.${s.id}.name`)}</span>
                    <Badge tone={on ? 'indigo' : 'slate'}>{t('perf.requestCount', { n: s.estimate(params) })}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs leading-5 text-slate-500">{t(`suite.${s.id}.desc`)}</p>
                </div>
              </label>
            );
          })}
        </div>
      </Card>

      <Card>
        <SectionTitle title={t('perf.params')} desc={t('perf.estTotal', { n: estimate })} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('perf.baselineCount')}>
            <input
              className={inputCls}
              type="number"
              min={1}
              max={50}
              disabled={running}
              value={params.baselineCount}
              onChange={(e) => set('baselineCount', Math.max(1, Number(e.target.value)))}
            />
          </Field>
          <Field label={t('perf.concLevels')} hint={t('perf.concLevelsHint')}>
            <input
              className={inputCls}
              disabled={running}
              defaultValue={params.concurrencyLevels.join(',')}
              onBlur={(e) => {
                const v = parseList(e.target.value);
                if (v.length) set('concurrencyLevels', v);
                else e.target.value = params.concurrencyLevels.join(',');
              }}
            />
          </Field>
          <Field label={t('perf.requestsPerLevel')}>
            <input
              className={inputCls}
              type="number"
              min={1}
              max={200}
              disabled={running}
              value={params.requestsPerLevel}
              onChange={(e) => set('requestsPerLevel', Math.max(1, Number(e.target.value)))}
            />
          </Field>
          <Field label={t('perf.stabRequests')}>
            <input
              className={inputCls}
              type="number"
              min={5}
              max={500}
              disabled={running}
              value={params.stabilityRequests}
              onChange={(e) => set('stabilityRequests', Math.max(5, Number(e.target.value)))}
            />
          </Field>
          <Field label={t('perf.stabConcurrency')}>
            <input
              className={inputCls}
              type="number"
              min={1}
              max={64}
              disabled={running}
              value={params.stabilityConcurrency}
              onChange={(e) => set('stabilityConcurrency', Math.max(1, Number(e.target.value)))}
            />
          </Field>
          <Field label={t('perf.longOutputTokens')}>
            <input
              className={inputCls}
              type="number"
              min={64}
              max={8192}
              step={64}
              disabled={running}
              value={params.longOutputTokens}
              onChange={(e) => set('longOutputTokens', Math.max(64, Number(e.target.value)))}
            />
          </Field>
          <Field label={t('perf.longOutputCount')}>
            <input
              className={inputCls}
              type="number"
              min={1}
              max={10}
              disabled={running}
              value={params.longOutputCount}
              onChange={(e) => set('longOutputCount', Math.max(1, Number(e.target.value)))}
            />
          </Field>
          <Field label={t('perf.sloTtft')} hint={t('perf.sloTtftHint')}>
            <input
              className={inputCls}
              type="number"
              min={100}
              step={100}
              disabled={running}
              value={params.sloTtftMs}
              onChange={(e) => set('sloTtftMs', Math.max(100, Number(e.target.value)))}
            />
          </Field>
          <Field label={t('perf.sloItl')} hint={t('perf.sloItlHint')}>
            <input
              className={inputCls}
              type="number"
              min={10}
              step={10}
              disabled={running}
              value={params.sloItlMs}
              onChange={(e) => set('sloItlMs', Math.max(10, Number(e.target.value)))}
            />
          </Field>
          <Field label={t('perf.ctxLengths')} hint={t('perf.ctxLengthsHint')}>
            <input
              className={inputCls}
              disabled={running}
              defaultValue={params.contextLengths.join(',')}
              onBlur={(e) => {
                const v = parseList(e.target.value);
                if (v.length) set('contextLengths', v);
                else e.target.value = params.contextLengths.join(',');
              }}
            />
          </Field>
        </div>
        <div className="mt-3 max-w-sm">
          <Toggle
            checked={params.warmup}
            onChange={(v) => set('warmup', v)}
            label={t('perf.warmup')}
            hint={t('perf.warmupHint')}
          />
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title={t('perf.capacity')}
            desc={t('perf.capacityDesc')}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {LOAD_PROFILES.map((p) => {
              const on = params.capacityProfiles.includes(p.id);
              return (
                <label
                  key={p.id}
                  className={`flex cursor-pointer gap-2.5 rounded-lg border p-2.5 transition ${
                    on ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200 hover:bg-slate-50'
                  } ${running ? 'pointer-events-none opacity-60' : ''}`}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-indigo-600"
                    checked={on}
                    onChange={() =>
                      set(
                        'capacityProfiles',
                        on
                          ? params.capacityProfiles.filter((x) => x !== p.id)
                          : [...params.capacityProfiles, p.id],
                      )
                    }
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-800">{t(`profile.${p.id}.name`)}</span>
                      <Badge tone={on ? 'indigo' : 'slate'}>{t('perf.capacityRatio', { ratio: p.ratio })}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">
                      {t('perf.capacityScene', { input: p.inputTokens, output: p.outputTokens, scene: t(`profile.${p.id}.scene`) })}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={t('perf.capacityLevels')} hint={t('perf.capacityLevelsHint')}>
              <input
                className={inputCls}
                disabled={running}
                defaultValue={params.capacityLevels.join(',')}
                onBlur={(e) => {
                  const v = parseList(e.target.value);
                  if (v.length) set('capacityLevels', v);
                  else e.target.value = params.capacityLevels.join(',');
                }}
              />
            </Field>
            <Field label={t('perf.capacityReqPerLevel')} hint={t('perf.capacityReqPerLevelHint')}>
              <input
                className={inputCls}
                type="number"
                min={2}
                max={100}
                disabled={running}
                value={params.capacityRequestsPerLevel}
                onChange={(e) =>
                  set('capacityRequestsPerLevel', Math.max(2, Number(e.target.value)))
                }
              />
            </Field>
            <Field label={t('perf.capacitySla')} hint={t('perf.capacitySlaHint')}>
              <input
                className={inputCls}
                type="number"
                min={500}
                max={600000}
                step={500}
                disabled={running}
                value={params.capacitySlaMs}
                onChange={(e) => set('capacitySlaMs', Math.max(500, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.capacityMinSuccess')}>
              <input
                className={inputCls}
                type="number"
                min={50}
                max={100}
                disabled={running}
                value={params.capacityMinSuccess}
                onChange={(e) =>
                  set('capacityMinSuccess', Math.min(100, Math.max(50, Number(e.target.value))))
                }
              />
            </Field>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            {t('perf.capacityEst', { n: params.capacityProfiles.length * params.capacityLevels.length * params.capacityRequestsPerLevel })}
          </p>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title={t('perf.probe')}
            desc={t('perf.probeDesc')}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t('perf.probeStart')} hint={t('perf.probeStartHint')}>
              <input
                className={inputCls}
                type="number"
                min={1000}
                max={1000000}
                step={1000}
                disabled={running}
                value={params.probeStart}
                onChange={(e) => set('probeStart', Math.max(1000, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.probeMax')} hint={t('perf.probeMaxHint')}>
              <input
                className={inputCls}
                type="number"
                min={1000}
                max={2000000}
                step={1000}
                disabled={running}
                value={params.probeMax}
                onChange={(e) => set('probeMax', Math.max(1000, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.probeBisect')} hint={t('perf.probeBisectHint')}>
              <input
                className={inputCls}
                type="number"
                min={0}
                max={8}
                disabled={running}
                value={params.probeBisect}
                onChange={(e) => set('probeBisect', Math.min(8, Math.max(0, Number(e.target.value))))}
              />
            </Field>
          </div>
          <p className="mt-2 text-[11px] text-amber-600">
            {t('perf.probeWarn', { max: params.probeMax, maxK: Math.round(params.probeMax / 1000) })}
          </p>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title={t('perf.ctxProbe')}
            desc={t('perf.ctxProbeDesc')}
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={t('perf.ctxProbeLengths')} hint={t('perf.ctxProbeLengthsHint')}>
              <input
                className={inputCls}
                disabled={running}
                defaultValue={params.ctxProbeLengths.join(',')}
                onBlur={(e) => {
                  const v = parseList(e.target.value);
                  if (v.length) set('ctxProbeLengths', v);
                  else e.target.value = params.ctxProbeLengths.join(',');
                }}
              />
            </Field>
            <Field label={t('perf.ctxProbeStart')} hint={t('perf.ctxProbeStartHint')}>
              <input
                className={inputCls}
                type="number"
                min={1}
                max={64}
                disabled={running}
                value={params.ctxProbeStartConcurrency}
                onChange={(e) =>
                  set('ctxProbeStartConcurrency', Math.max(1, Number(e.target.value)))
                }
              />
            </Field>
            <Field
              label={t('perf.ctxProbeMax')}
              hint={t('perf.ctxProbeMaxHint')}
            >
              <input
                className={inputCls}
                type="number"
                min={1}
                max={256}
                disabled={running}
                value={params.ctxProbeMaxConcurrency}
                onChange={(e) => set('ctxProbeMaxConcurrency', Math.max(1, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.capacityReqPerLevel')}>
              <input
                className={inputCls}
                type="number"
                min={1}
                max={20}
                disabled={running}
                value={params.ctxProbeRequestsPerLevel}
                onChange={(e) =>
                  set('ctxProbeRequestsPerLevel', Math.max(1, Number(e.target.value)))
                }
              />
            </Field>
            <Field label={t('perf.ctxProbeSla')}>
              <input
                className={inputCls}
                type="number"
                min={1000}
                step={1000}
                disabled={running}
                value={params.ctxProbeSlaMs}
                onChange={(e) => set('ctxProbeSlaMs', Math.max(1000, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.ctxProbeMinSuccess')}>
              <input
                className={inputCls}
                type="number"
                min={50}
                max={100}
                disabled={running}
                value={params.ctxProbeMinSuccess}
                onChange={(e) =>
                  set('ctxProbeMinSuccess', Math.min(100, Math.max(50, Number(e.target.value))))
                }
              />
            </Field>
          </div>
          <p className="mt-2 text-[11px] text-amber-600">
            {t('perf.ctxProbeWarn', {
              perLevel: params.ctxProbeRequestsPerLevel,
              levels: Math.floor(Math.log2(Math.max(1, params.ctxProbeMaxConcurrency) / Math.max(1, params.ctxProbeStartConcurrency))) + 1,
            })}
          </p>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title={t('perf.qps')}
            desc={t('perf.qpsDesc')}
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={t('perf.qpsTarget')} hint={t('perf.qpsTargetHint')}>
              <input
                className={inputCls}
                type="number"
                min={0.1}
                step={0.5}
                disabled={running}
                value={params.qpsTarget}
                onChange={(e) => set('qpsTarget', Math.max(0.1, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.qpsArrival')} hint={t('perf.qpsArrivalHint')}>
              <select
                className={inputCls}
                disabled={running}
                value={params.qpsArrival}
                onChange={(e) => set('qpsArrival', e.target.value as 'uniform' | 'poisson')}
              >
                <option value="uniform">{t('perf.qpsArrivalUniform')}</option>
                <option value="poisson">{t('perf.qpsArrivalPoisson')}</option>
              </select>
            </Field>
            <Field label={t('perf.qpsInputTokens')} hint={t('perf.qpsInputTokensHint')}>
              <input
                className={inputCls}
                type="number"
                min={100}
                step={1000}
                disabled={running}
                value={params.qpsInputTokens}
                onChange={(e) => set('qpsInputTokens', Math.max(100, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.qpsOutputTokens')} hint={t('perf.qpsOutputTokensHint')}>
              <input
                className={inputCls}
                type="number"
                min={1}
                disabled={running}
                value={params.qpsOutputTokens}
                onChange={(e) => set('qpsOutputTokens', Math.max(1, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.qpsWarmupSec')} hint={t('perf.qpsWarmupSecHint')}>
              <input
                className={inputCls}
                type="number"
                min={0}
                max={300}
                disabled={running}
                value={params.qpsWarmupSec}
                onChange={(e) => set('qpsWarmupSec', Math.max(0, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.qpsDurationSec')} hint={t('perf.qpsDurationSecHint')}>
              <input
                className={inputCls}
                type="number"
                min={1}
                max={600}
                disabled={running}
                value={params.qpsDurationSec}
                onChange={(e) => set('qpsDurationSec', Math.max(1, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.qpsNoCacheDurationSec')} hint={t('perf.qpsNoCacheDurationSecHint')}>
              <input
                className={inputCls}
                type="number"
                min={0}
                max={600}
                disabled={running}
                value={params.qpsNoCacheDurationSec}
                onChange={(e) => set('qpsNoCacheDurationSec', Math.max(0, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.qpsMaxInFlight')} hint={t('perf.qpsMaxInFlightHint')}>
              <input
                className={inputCls}
                type="number"
                min={1}
                max={5000}
                disabled={running}
                value={params.qpsMaxInFlight}
                onChange={(e) => set('qpsMaxInFlight', Math.max(1, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.qpsStandardTpm')} hint={t('perf.qpsStandardTpmHint')}>
              <input
                className={inputCls}
                type="number"
                min={0}
                step={10000}
                disabled={running}
                value={params.qpsStandardTpm}
                onChange={(e) => set('qpsStandardTpm', Math.max(0, Number(e.target.value)))}
              />
            </Field>
            <Field label={t('perf.qpsVideoPct')} hint={t('perf.qpsVideoPctHint')}>
              <input
                className={inputCls}
                type="number"
                min={0}
                max={100}
                disabled={running}
                value={params.qpsVideoPct}
                onChange={(e) => set('qpsVideoPct', Math.min(100, Math.max(0, Number(e.target.value))))}
              />
            </Field>
          </div>
          <p className="mt-2 text-[11px] text-amber-600">
            {t('perf.qpsWarn', { qps: params.qpsTarget, sec: params.qpsDurationSec, tokens: fmtRate(params.qpsInputTokens * params.qpsTarget * params.qpsDurationSec) })}
          </p>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title={t('perf.longTask')}
            desc={t('perf.longTaskDesc')}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('perf.longTaskInputs')} hint={t('perf.longTaskInputsHint')}>
              <input
                className={inputCls}
                disabled={running}
                defaultValue={params.longTaskInputs.join(',')}
                onBlur={(e) => {
                  const v = parseList(e.target.value);
                  if (v.length) set('longTaskInputs', v);
                  else e.target.value = params.longTaskInputs.join(',');
                }}
              />
            </Field>
            <Field label={t('perf.longTaskOutputs')} hint={t('perf.longTaskOutputsHint')}>
              <input
                className={inputCls}
                disabled={running}
                defaultValue={params.longTaskOutputs.join(',')}
                onBlur={(e) => {
                  const v = parseList(e.target.value);
                  if (v.length) set('longTaskOutputs', v);
                  else e.target.value = params.longTaskOutputs.join(',');
                }}
              />
            </Field>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            {t('perf.longTaskNote')}
          </p>
        </div>

        <div className="mt-4 flex items-center gap-3">
          {running ? (
            <Button variant="danger" onClick={onStop}>
              <Square className="h-4 w-4" /> {t('perf.stop')}
            </Button>
          ) : (
            <Button onClick={onRun} disabled={!selected.length}>
              <Play className="h-4 w-4" /> {t('perf.start')}
            </Button>
          )}
          {!selected.length && <span className="text-xs text-slate-400">{t('perf.needSelect')}</span>}
        </div>
      </Card>

      {(running || records.length > 0) && (
        <Card>
          <SectionTitle
            title={t('perf.live')}
            desc={progress.label || t('perf.waiting')}
            right={
              records.length ? (
                <span className="text-xs text-slate-400">{t('perf.totalRecords', { n: records.length })}</span>
              ) : undefined
            }
          />
          {running && <ProgressBar value={progress.done} max={progress.total} label={t('perf.reqProgress')} />}

          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            <Stat label={t('perf.successRate')} value={fmtPct(live.total.successRate, 0)} sub={`${live.total.ok}/${live.total.count}`} />
            <Stat label="TTFT P50" value={fmtMs(live.ttft.p50)} sub={`P95 ${fmtMs(live.ttft.p95)}`} />
            <Stat label={t('perf.totalP50')} value={fmtMs(live.total.p50)} sub={`P95 ${fmtMs(live.total.p95)}`} />
            <Stat label={t('perf.avgTps')} value={live.tps.ok ? `${fmtNum(live.tps.mean)} tok/s` : '—'} sub={t('perf.decodePhase')} />
            <Stat label={t('perf.failCount')} value={String(live.total.failed)} sub={live.total.failed ? t('perf.failSeeBelow') : t('perf.failNone')} />
            <Stat label={t('perf.avgOutput')} value={records.length ? `${fmtNum(records.reduce((a, r) => a + r.completionTokens, 0) / Math.max(1, live.total.ok), 0)} tok` : '—'} sub={t('perf.perRequest')} />
          </div>

          <div className="mt-3 max-h-80 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-2.5 py-2 text-left font-medium">#</th>
                  <th className="px-2.5 py-2 text-left font-medium">{t('perf.colLabel')}</th>
                  <th className="px-2.5 py-2 text-left font-medium">{t('perf.colStatus')}</th>
                  <th className="px-2.5 py-2 text-right font-medium">TTFT</th>
                  <th className="px-2.5 py-2 text-right font-medium">{t('perf.colTotal')}</th>
                  <th className="px-2.5 py-2 text-right font-medium">{t('perf.colOutputTokens')}</th>
                  <th className="px-2.5 py-2 text-right font-medium">tok/s</th>
                  <th className="px-2.5 py-2 text-left font-medium">{t('perf.colError')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent.map((r, i) => (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="px-2.5 py-1.5 text-slate-400 tabular-nums">{records.length - i}</td>
                    <td className="px-2.5 py-1.5 text-slate-700">{r.label}</td>
                    <td className="px-2.5 py-1.5">
                      {r.ok ? (
                        <span className="text-emerald-600">{t('perf.statusOk')}</span>
                      ) : (
                        <span className="text-rose-600">{t('perf.statusFail')}</span>
                      )}
                    </td>
                    <td className="px-2.5 py-1.5 text-right tabular-nums">{fmtMs(r.ttftMs)}</td>
                    <td className="px-2.5 py-1.5 text-right tabular-nums">{fmtMs(r.totalMs)}</td>
                    <td className="px-2.5 py-1.5 text-right tabular-nums">
                      {r.completionTokens}
                      {r.tokensEstimated ? <span className="text-slate-300">*</span> : null}
                    </td>
                    <td className="px-2.5 py-1.5 text-right tabular-nums">{r.ok ? fmtNum(r.tps) : '—'}</td>
                    <td className="max-w-64 truncate px-2.5 py-1.5 text-rose-600" title={r.error}>
                      {r.error ?? ''}
                    </td>
                  </tr>
                ))}
                {!recent.length && (
                  <tr>
                    <td colSpan={8} className="px-3 py-8 text-center text-slate-400">
                      <Activity className="mx-auto mb-1 h-4 w-4" />
                      {t('perf.noRecords')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            {t('perf.estimatedNote')}
          </p>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="mt-0.5 text-sm font-semibold text-slate-800 tabular-nums">{value}</div>
      {sub && <div className="text-[11px] text-slate-400">{sub}</div>}
    </div>
  );
}
