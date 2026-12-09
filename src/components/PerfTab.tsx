// 性能测试页：套件选择、参数、实时结果

import { useMemo } from 'react';
import { Activity, Play, Square } from 'lucide-react';
import { LOAD_PROFILES, PERF_SUITES, totalEstimatedRequests } from '../engine/perfSuites';
import { summarizeRecords, fmtMs, fmtNum, fmtPct, fmtRate } from '../lib/stats';
import type { PerfParams, RequestRecord } from '../types';
import { Badge, Button, Card, Field, inputCls, ProgressBar, SectionTitle, Toggle } from './ui';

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
          title="测试套件"
          desc="勾选要执行的性能项目，建议至少包含「单并发基线」与「并发压测」"
          right={
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => onSelected(PERF_SUITES.map((s) => s.id))} disabled={running}>
                全选
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onSelected([])} disabled={running}>
                清空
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
                    <span className="text-sm font-medium text-slate-800">{s.name}</span>
                    <Badge tone={on ? 'indigo' : 'slate'}>{s.estimate(params)} 个请求</Badge>
                  </div>
                  <p className="mt-0.5 text-xs leading-5 text-slate-500">{s.desc}</p>
                </div>
              </label>
            );
          })}
        </div>
      </Card>

      <Card>
        <SectionTitle title="测试参数" desc={`预计共发起 ${estimate} 个请求`} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="基线请求数">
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
          <Field label="并发级别（逗号分隔）" hint="例如 1,2,4,8,16">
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
          <Field label="每级并发请求数">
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
          <Field label="稳定性请求总数">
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
          <Field label="稳定性并发数">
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
          <Field label="长输出目标 tokens">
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
          <Field label="长输出次数">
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
          <Field label="SLO·TTFT 阈值（ms）" hint="goodput：首 token 不超过该值">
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
          <Field label="SLO·ITL 阈值（ms）" hint="goodput：token 间延迟不超过该值">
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
          <Field label="上下文长度（tokens，逗号分隔）" hint="例如 2000,8000,16000,32000">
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
            label="基线测试前发送一次预热请求"
            hint="排除首次连接建链、DNS 与冷启动带来的干扰"
          />
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title="比例×并发容量"
            desc="选择要测的「输入:输出」负载画像，逐级加压测出各比例可支撑的最大并发与 RPM / TPM"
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
                      <span className="text-sm font-medium text-slate-800">{p.name}</span>
                      <Badge tone={on ? 'indigo' : 'slate'}>输入:输出 {p.ratio}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">
                      约 {p.inputTokens} → {p.outputTokens} tokens · {p.scene}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="容量并发级别（逗号分隔）" hint="例如 1,2,4,8,16,32">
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
            <Field label="每级请求数" hint="越大越准，耗时越长">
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
            <Field label="达标线：P95 耗时上限 (ms)" hint="超过即视为该并发不可用">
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
            <Field label="达标线：最低成功率 (%)">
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
            预计请求数：{params.capacityProfiles.length * params.capacityLevels.length * params.capacityRequestsPerLevel}{' '}
            个（画像数 × 并发级别数 × 每级请求数）。若要测出真实上限，请把并发级别一路加到出现失败或超时为止。
          </p>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title="上下文长度探测"
            desc="倍增试探 + 二分收窄，测出模型实际可用的最大上下文，并解析服务端声明的上限"
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="起始长度 (tokens)" hint="第一次试探的长度">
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
            <Field label="探测上限 (tokens)" hint="超过该长度即停止试探">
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
            <Field label="二分次数" hint="命中超窗后收窄区间，0 表示不收窄">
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
            注意：探测会发送多次超长输入，token 消耗较大（上限 {params.probeMax} tokens 时单次最高约{' '}
            {Math.round(params.probeMax / 1000)}K 输入 tokens）。想省额度可调低探测上限或把二分次数设为 0。
          </p>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title="上下文×并发探测"
            desc="覆盖 128K/256K/512K/1M 上下文阶梯，并发不设固定上限：从起始并发逐级加倍加压，直到成功率或 P95 突破达标线，探测每个长度可支撑的最大并发"
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="上下文阶梯（tokens，逗号分隔）" hint="默认 128000,256000,512000,1024000（128K~1M）">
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
            <Field label="起始并发" hint="从该并发开始逐级加倍（1→2→4→8…）">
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
              label="并发安全上限"
              hint="探测不预设并发上限，此值仅防失控；触顶说明容量可能更高"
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
            <Field label="每级请求数">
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
            <Field label="达标线 P95 上限（ms）">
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
            <Field label="达标线最低成功率（%）">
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
            ⚠️ 超长上下文探测的 token 消耗非常大：1M tokens 的输入 × 每级 {params.ctxProbeRequestsPerLevel}{' '}
            个请求 × 最多 {Math.floor(Math.log2(Math.max(1, params.ctxProbeMaxConcurrency) / Math.max(1, params.ctxProbeStartConcurrency))) + 1}{' '}
            级，单阶梯最高可能消耗数千万 tokens。请确认额度充足，或删减阶梯后再运行。
          </p>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title="QPS 定额压测（双场景）"
            desc="开环 QPS 发压：半速预热排空后，有缓存（重复前缀）与无缓存（唯一前缀）两组场景独立展示，TPM 含收尾不含预热"
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="目标 QPS" hint="按时刻表开环发送，无缓存组同速率">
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
            <Field label="到达模式" hint="均匀=固定间隔；泊松=突发抖动">
              <select
                className={inputCls}
                disabled={running}
                value={params.qpsArrival}
                onChange={(e) => set('qpsArrival', e.target.value as 'uniform' | 'poisson')}
              >
                <option value="uniform">均匀（固定间隔）</option>
                <option value="poisson">泊松（突发抖动）</option>
              </select>
            </Field>
            <Field label="输入预算（tokens）" hint="默认 64000（64K 输入）">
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
            <Field label="生成预算（tokens）" hint="含思考预算，默认 128">
              <input
                className={inputCls}
                type="number"
                min={1}
                disabled={running}
                value={params.qpsOutputTokens}
                onChange={(e) => set('qpsOutputTokens', Math.max(1, Number(e.target.value)))}
              />
            </Field>
            <Field label="预热时长（秒）" hint="按一半 QPS 发送，排空后才开始正式发压">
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
            <Field label="有缓存时长（秒）" hint="正式发压，默认 60">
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
            <Field label="无缓存时长（秒）" hint="短时压测不预热，默认 30">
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
            <Field label="最大在途" hint="在途请求数保护上限，默认 500">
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
            <Field label="标准 TPM（验收判定）" hint="低档验收下限 = 标准的 50%；0 表示不判定">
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
            <Field label="视频占比（%）" hint="混入有缓存组；不支持图片的渠道强制为 0%">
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
            ⚠️ 64K 输入 × {params.qpsTarget} QPS 会持续消耗大量 tokens：有缓存 {params.qpsDurationSec}s 约{' '}
            {fmtRate(params.qpsInputTokens * params.qpsTarget * params.qpsDurationSec)} 输入 tokens。
            请确认额度充足后再运行。
          </p>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title="超长任务性能"
            desc="长输入看预填充吞吐，长输出看持续解码与后段衰减"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="长输入阶梯（tokens，逗号分隔）" hint="例如 16000,32000,64000,128000">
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
            <Field label="长输出目标（tokens，逗号分隔）" hint="例如 4096,8192,16384">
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
            长输入阶梯会自动跳过超出「上下文长度探测」结论的部分，避免无谓的失败请求。
          </p>
        </div>

        <div className="mt-4 flex items-center gap-3">
          {running ? (
            <Button variant="danger" onClick={onStop}>
              <Square className="h-4 w-4" /> 停止测试
            </Button>
          ) : (
            <Button onClick={onRun} disabled={!selected.length}>
              <Play className="h-4 w-4" /> 开始性能测试
            </Button>
          )}
          {!selected.length && <span className="text-xs text-slate-400">请先勾选至少一个套件</span>}
        </div>
      </Card>

      {(running || records.length > 0) && (
        <Card>
          <SectionTitle
            title="实时结果"
            desc={progress.label || '等待中'}
            right={
              records.length ? (
                <span className="text-xs text-slate-400">共 {records.length} 条记录</span>
              ) : undefined
            }
          />
          {running && <ProgressBar value={progress.done} max={progress.total} label="请求进度" />}

          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            <Stat label="成功率" value={fmtPct(live.total.successRate, 0)} sub={`${live.total.ok}/${live.total.count}`} />
            <Stat label="TTFT P50" value={fmtMs(live.ttft.p50)} sub={`P95 ${fmtMs(live.ttft.p95)}`} />
            <Stat label="总耗时 P50" value={fmtMs(live.total.p50)} sub={`P95 ${fmtMs(live.total.p95)}`} />
            <Stat label="平均吞吐" value={live.tps.ok ? `${fmtNum(live.tps.mean)} tok/s` : '—'} sub="解码阶段" />
            <Stat label="失败数" value={String(live.total.failed)} sub={live.total.failed ? '见下方错误列' : '无'} />
            <Stat label="平均输出" value={records.length ? `${fmtNum(records.reduce((a, r) => a + r.completionTokens, 0) / Math.max(1, live.total.ok), 0)} tok` : '—'} sub="每请求" />
          </div>

          <div className="mt-3 max-h-80 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-2.5 py-2 text-left font-medium">#</th>
                  <th className="px-2.5 py-2 text-left font-medium">标签</th>
                  <th className="px-2.5 py-2 text-left font-medium">状态</th>
                  <th className="px-2.5 py-2 text-right font-medium">TTFT</th>
                  <th className="px-2.5 py-2 text-right font-medium">总耗时</th>
                  <th className="px-2.5 py-2 text-right font-medium">输出 tokens</th>
                  <th className="px-2.5 py-2 text-right font-medium">tok/s</th>
                  <th className="px-2.5 py-2 text-left font-medium">错误</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent.map((r, i) => (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="px-2.5 py-1.5 text-slate-400 tabular-nums">{records.length - i}</td>
                    <td className="px-2.5 py-1.5 text-slate-700">{r.label}</td>
                    <td className="px-2.5 py-1.5">
                      {r.ok ? (
                        <span className="text-emerald-600">成功</span>
                      ) : (
                        <span className="text-rose-600">失败</span>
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
                      暂无请求记录
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            带 * 的 token 数为本地估算（接口未返回 usage）。仅显示最近 40 条，完整数据见报告。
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
