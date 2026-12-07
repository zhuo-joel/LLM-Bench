// KVV 契约预检页：套件选择、参数、实时结果

import { useMemo } from 'react';
import { ExternalLink, Play, ShieldCheck, Square } from 'lucide-react';
import { KVV_SUITES, kvvGate } from '../kvv/suites';
import type { KvvCheck, KvvParams, KvvStatus, KvvSuiteResult } from '../kvv/suites';
import { KVV_BLOG_URL, KVV_REPO_URL } from '../kvv/data';
import { fmtDuration } from '../lib/stats';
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
          title="Kimi Vendor Verifier（KVV）契约预检"
          desc="复刻 Moonshot 开源的 KVV 预检层：先确认接口按同一套协议工作，再谈能力分数"
          right={
            <a
              href={KVV_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline"
            >
              官方仓库 <ExternalLink className="h-3 w-3" />
            </a>
          }
        />
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs leading-5 text-amber-800">
          <b>为什么先跑预检：</b>KVV 分两层——契约预检与能力 benchmark。预检失败时分数不可比
          （无法区分「模型能力缺陷」与「工程实现偏差」），正确做法是修实现后重跑，而不是跳过失败项直接跑分。
          本页实现的是<b>预检层</b>；OCRBench / MMMU Pro / BEAM / DeepSWE 需要数据集与数小时 GPU，请用官方仓库运行。
          <a
            href={KVV_BLOG_URL}
            target="_blank"
            rel="noreferrer"
            className="ml-1 underline hover:text-amber-900"
          >
            官方说明
          </a>
        </div>
      </Card>

      <Card>
        <SectionTitle
          title="预检套件"
          desc="勾选要执行的契约校验，建议全选"
          right={
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSelected(KVV_SUITES.map((s) => s.id))}
                disabled={running}
              >
                全选
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onSelected([])} disabled={running}>
                清空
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
                    <span className="text-sm font-medium text-slate-800">{s.name}</span>
                    <Badge tone={on ? 'indigo' : 'slate'}>约 {s.estimate(params)} 个请求</Badge>
                  </div>
                  <p className="mt-0.5 text-xs leading-5 text-slate-500">{s.desc}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">{s.source}</p>
                </div>
              </label>
            );
          })}
        </div>
      </Card>

      <Card>
        <SectionTitle title="预检参数" desc={`预计共发起 ${estimate} 个请求`} />

        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="思考参数格式（THINK_MODE）"
            hint={
              params.thinkMode === 'kimi'
                ? 'Kimi 官方 API：使用私有 thinking 对象'
                : 'vLLM / SGLang / KTransformers：使用标准 reasoning_effort'
            }
          >
            <select
              className={inputCls}
              disabled={running}
              value={params.thinkMode}
              onChange={(e) => set('thinkMode', e.target.value as KvvParams['thinkMode'])}
            >
              <option value="kimi">kimi（官方 API）</option>
              <option value="opensource">opensource（开源部署）</option>
            </select>
          </Field>
          <Field
            label="输出上限参数名（KVV_TOKEN_PARAM）"
            hint="部分端点只接受 max_completion_tokens"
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
            label="启用 reasoning_effort / thinking.effort"
            hint="K3 系列才支持；K2.6 等旧模型请关闭"
          />
          <Toggle
            checked={params.featuresNegative}
            onChange={(v) => set('featuresNegative', v)}
            label="运行「应被拒绝」的负例"
            hint="非法参数、畸形工具声明等必须返回 400；仅 Kimi 平台层实现"
          />
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title="工具调用 JSON Schema"
            desc="221 个 walle 合法 Schema + 59 个 Go 校验用例；全跑很慢，建议先跑小样本"
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="walle 用例数上限" hint="共 221 个可用，0 表示不限制">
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
            <Field label="输出上限 tokens">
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
                label="同时测流式与非流式"
                hint="KVV 官方每个用例都跑两种模式"
              />
              <Toggle
                checked={params.schemaThinking}
                onChange={(v) => set('schemaThinking', v)}
                label="工具调用请求开启思考"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <SectionTitle
            title="prompt token 计数"
            desc="期望值来自 Kimi 参考分词器，仅对 Kimi 系列模型有可比性"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="用例数上限" hint="文本 59 条 + 视觉 13 条">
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
                label="包含视觉用例"
                hint="需模型支持图片输入；会按用例尺寸缩放内置夹具"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          {running ? (
            <Button variant="danger" onClick={onStop}>
              <Square className="h-4 w-4" /> 停止预检
            </Button>
          ) : (
            <Button onClick={onRun} disabled={!selected.length}>
              <Play className="h-4 w-4" /> 开始契约预检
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

      {gate && (
        <Card>
          <SectionTitle title="准入判定" desc="KVV 的 gate 语义：预检不通过则不具备进入正式 benchmark 的条件" />
          <div
            className={`rounded-lg border p-3 ${
              gate.passed
                ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
                : 'border-rose-200 bg-rose-50/60 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4" />
              {gate.passed ? '预检通过，具备进入正式 benchmark 的条件' : '预检未通过，不具备进入正式评分的条件'}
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
            状态语义：PASS 断言全部通过；FAIL 可复现的契约断言失败；SKIP 按规则不适用；BLOCKED
            外部依赖阻止运行；INFRA 网络或服务端错误导致无法判断。SKIP 与 BLOCKED 都不等于通过。
          </p>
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
                  <th className="px-2.5 py-2 text-left font-medium">状态</th>
                  <th className="px-2.5 py-2 text-left font-medium">用例</th>
                  <th className="px-2.5 py-2 text-left font-medium">期望</th>
                  <th className="px-2.5 py-2 text-left font-medium">实际</th>
                  <th className="px-2.5 py-2 text-left font-medium">说明</th>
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
