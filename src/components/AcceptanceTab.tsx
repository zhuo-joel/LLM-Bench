// 供应商接入验收页：套件选择、参数、效果验收对照表、实时结果

import { useMemo } from 'react';
import { ClipboardCheck, Play, Square } from 'lucide-react';
import { ACC_SUITES, accGate, accuracyVerdict } from '../acceptance/suites';
import type { AccCheck, AccParams, AccuracyRow, AccStatus, AccSuiteResult } from '../acceptance/suites';
import { fmtDuration } from '../lib/stats';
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
          title="供应商接入验收"
          desc="把统一验收清单固化为可执行的测试套件：能自动探测的自动跑，供应商策略项转人工确认"
        />
        <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-xs leading-5 text-indigo-800">
          <b>验收标准说明：</b>本页覆盖验收清单第一部分（能力验收）：鉴权与安全、错误信息返回、返回内容正确性、
          结构化输出、工具调用、usage 结构体、多轮对话、思考开关与 EOS 抑制、Cache、多模态、联网搜索、mid-system，
          以及供应商策略人工确认项（增速限流 / 封禁 / 免审核白名单 / 模型特有能力）。
          状态语义：PASS 断言通过 · FAIL 可复现的失败 · SKIP 按规则不适用 · MANUAL 需人工确认 · INFRA 网络/服务端错误无法判断。
          <b>MANUAL 不等于通过，也不阻塞判定。</b>
        </div>
      </Card>

      <Card>
        <SectionTitle
          title="验收套件"
          desc="勾选要执行的验收项，建议全选"
          right={
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => onSelected(ACC_SUITES.map((s) => s.id))} disabled={running}>
                全选
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onSelected([])} disabled={running}>
                清空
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
                    <span className="text-sm font-medium text-slate-800">{s.name}</span>
                    <Badge tone={on ? 'indigo' : 'slate'}>约 {s.estimate(params)} 个请求</Badge>
                  </div>
                  <p className="mt-0.5 text-xs leading-5 text-slate-500">{s.desc}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">清单条目：{s.requirement}</p>
                </div>
              </label>
            );
          })}
        </div>
      </Card>

      <Card>
        <SectionTitle title="验收参数" desc={`预计共发起 ${estimate} 个请求`} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="思考参数风格"
            hint="auto 跟随左侧端点配置的 thinkingStyle；用于思考开关/EOS 抑制与工具调用 Thinking 兼容探测"
          >
            <select
              className={inputCls}
              disabled={running}
              value={params.thinkingStyle}
              onChange={(e) => set('thinkingStyle', e.target.value as AccParams['thinkingStyle'])}
            >
              <option value="auto">auto（跟随端点配置）</option>
              <option value="standard">standard（reasoning_effort）</option>
              <option value="kimi">kimi（私有 thinking 对象）</option>
            </select>
          </Field>
          <Field label="超限图片探测尺寸（像素）" hint="生成大尺寸图片探测超限错误提示">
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
            label="联网搜索开启参数（JSON，可选）"
            hint='各厂商参数不统一，例如 {"tools":[{"type":"web_search"}]} 或 {"enable_search":true}；留空则联网搜索转人工确认'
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
              <Square className="h-4 w-4" /> 停止验收
            </Button>
          ) : (
            <Button onClick={onRun} disabled={!selected.length}>
              <Play className="h-4 w-4" /> 开始接入验收
            </Button>
          )}
          {!selected.length && <span className="text-xs text-slate-400">请先勾选至少一个套件</span>}
          {running && (
            <span className="text-xs text-slate-500">
              {progress.label || '进行中'}（{progress.done}/{progress.total}）
            </span>
          )}
        </div>
      </Card>

      <Card>
        <SectionTitle
          title="模型效果验收（Accuracy Results）"
          desc={`要求供应商实测与官方结果 ±2%~±4% 浮动视为通过，当前容差 ±${tolerancePct}%`}
          right={
            <Badge tone={accSummary.filled === verdicts.length && accSummary.passed === accSummary.filled ? 'green' : 'amber'}>
              {accSummary.filled}/{verdicts.length} 已填 · {accSummary.passed} 达标
            </Badge>
          }
        />
        <div className="mb-3 flex items-center gap-2">
          <span className="text-xs text-slate-500">判定容差 ±</span>
          <input
            className={`${inputCls} w-20`}
            type="number"
            min={1}
            max={10}
            step={0.5}
            value={tolerancePct}
            onChange={(e) => onTolerancePct(Math.max(1, Math.min(10, Number(e.target.value))))}
          />
          <span className="text-xs text-slate-500">%（验收清单要求 ±2%~±4%）</span>
        </div>
        <div className="overflow-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-2.5 py-2 text-left font-medium">数据集</th>
                <th className="w-28 px-2.5 py-2 text-left font-medium">官方结果（%）</th>
                <th className="w-28 px-2.5 py-2 text-left font-medium">供应商实测（%）</th>
                <th className="w-20 px-2.5 py-2 text-left font-medium">差值</th>
                <th className="w-20 px-2.5 py-2 text-left font-medium">判定</th>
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
                      <Badge tone="slate">待填</Badge>
                    ) : v.pass ? (
                      <Badge tone="green">通过</Badge>
                    ) : (
                      <Badge tone="red">超标</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] leading-4 text-slate-400">
          效果验收需要数据集与算力，请在官方评测框架跑完后把结果填入此表；判定结果会随报告导出。
        </p>
      </Card>

      {gate && (
        <Card>
          <SectionTitle title="验收判定" desc="FAIL 或 INFRA 即不通过；MANUAL/SKIP 不等于通过也不阻塞判定" />
          <div
            className={`rounded-lg border p-3 ${
              gate.passed
                ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
                : 'border-rose-200 bg-rose-50/60 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ClipboardCheck className="h-4 w-4" />
              {gate.passed ? '接入验收通过' : '接入验收未通过'}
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
            title={s.name}
            desc={s.desc}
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
                  <th className="px-2.5 py-2 text-left font-medium">状态</th>
                  <th className="px-2.5 py-2 text-left font-medium">用例</th>
                  <th className="px-2.5 py-2 text-left font-medium">期望</th>
                  <th className="px-2.5 py-2 text-left font-medium">实际</th>
                  <th className="px-2.5 py-2 text-left font-medium">说明</th>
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
