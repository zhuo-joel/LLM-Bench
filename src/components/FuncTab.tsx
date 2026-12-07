// 功能测试页：用例选择、参数、实时结果

import { useMemo } from 'react';
import { CheckSquare, Play, Square } from 'lucide-react';
import { FUNC_CASES, FUNC_CATEGORIES } from '../engine/funcCases';
import { fmtMs } from '../lib/stats';
import type { FuncCase, FuncParams, FuncResult } from '../types';
import { Badge, Button, Card, Field, inputCls, ProgressBar, SectionTitle, Toggle } from './ui';

export function FuncTab({
  params,
  onParams,
  selected,
  onSelected,
  running,
  progress,
  results,
  onRun,
  onStop,
}: {
  params: FuncParams;
  onParams: (p: FuncParams) => void;
  selected: string[];
  onSelected: (ids: string[]) => void;
  running: boolean;
  progress: { done: number; total: number; label: string };
  results: FuncResult[];
  onRun: () => void;
  onStop: () => void;
}) {
  const resultMap = useMemo(() => {
    const m = new Map<string, FuncResult>();
    for (const r of results) m.set(r.caseId, r);
    return m;
  }, [results]);

  const selectedSet = new Set(selected);
  const set = <K extends keyof FuncParams>(key: K, value: FuncParams[K]) =>
    onParams({ ...params, [key]: value });

  const toggle = (id: string) =>
    onSelected(selectedSet.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const selectCategory = (cat: string) => {
    const ids = FUNC_CASES.filter((c) => c.category === cat).map((c) => c.id);
    const allOn = ids.every((id) => selectedSet.has(id));
    if (allOn) onSelected(selected.filter((id) => !ids.includes(id)));
    else onSelected([...new Set([...selected, ...ids])]);
  };

  const totalWeight = FUNC_CASES.filter((c) => selectedSet.has(c.id)).reduce((a, c) => a + c.weight, 0);

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle
          title="测试用例"
          desc={`共 ${FUNC_CASES.length} 项，覆盖 10 个能力维度；已选 ${selected.length} 项（权重合计 ${totalWeight}）`}
          right={
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={running}
                onClick={() => onSelected(FUNC_CASES.map((c) => c.id))}
              >
                全选
              </Button>
              <Button variant="ghost" size="sm" disabled={running} onClick={() => onSelected([])}>
                清空
              </Button>
            </div>
          }
        />

        <div className="mb-3 flex flex-wrap gap-1.5">
          {FUNC_CATEGORIES.map((cat) => {
            const ids = FUNC_CASES.filter((c) => c.category === cat).map((c) => c.id);
            const on = ids.every((id) => selectedSet.has(id));
            const some = ids.some((id) => selectedSet.has(id));
            return (
              <button
                key={cat}
                type="button"
                disabled={running}
                onClick={() => selectCategory(cat)}
                className={`rounded-full border px-2.5 py-1 text-xs transition cursor-pointer ${
                  on
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                    : some
                      ? 'border-indigo-200 bg-white text-indigo-600'
                      : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                {cat}（{ids.length}）
              </button>
            );
          })}
        </div>

        <div className="grid gap-2 md:grid-cols-2">
          {FUNC_CASES.map((c) => (
            <CaseItem
              key={c.id}
              c={c}
              checked={selectedSet.has(c.id)}
              onToggle={() => toggle(c.id)}
              result={resultMap.get(c.id)}
              disabled={running}
            />
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle title="执行参数" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="并发数" hint="用例之间互不依赖，可适当并发以缩短总时长">
            <select
              className={inputCls}
              disabled={running}
              value={params.parallel}
              onChange={(e) => set('parallel', Number(e.target.value))}
            >
              <option value={1}>1（串行，结果最稳定）</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
              <option value={4}>4</option>
            </select>
          </Field>
          <Field label="裁判模型 ID（可选）" hint="留空则使用被测模型自身作为裁判">
            <input
              className={inputCls}
              disabled={running || !params.useJudge}
              placeholder="例如 gpt-4o"
              value={params.judgeModel}
              onChange={(e) => set('judgeModel', e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-2 max-w-lg">
          <Toggle
            checked={params.useJudge}
            onChange={(v) => set('useJudge', v)}
            label="启用裁判模型对主观题打分"
            hint="对摘要、翻译、代码质量、创意写作等用例，按 6:4 融合规则分与裁判分"
          />
        </div>

        <div className="mt-4 flex items-center gap-3">
          {running ? (
            <Button variant="danger" onClick={onStop}>
              <Square className="h-4 w-4" /> 停止测试
            </Button>
          ) : (
            <Button onClick={onRun} disabled={!selected.length}>
              <Play className="h-4 w-4" /> 开始功能测试
            </Button>
          )}
          {!selected.length && <span className="text-xs text-slate-400">请先选择至少一个用例</span>}
        </div>
      </Card>

      {(running || results.length > 0) && (
        <Card>
          <SectionTitle
            title="实时结果"
            desc={progress.label || '等待中'}
            right={
              results.length ? (
                <span className="text-xs text-slate-400">
                  通过 {results.filter((r) => r.passed).length} / {results.length}
                </span>
              ) : undefined
            }
          />
          {running && <ProgressBar value={progress.done} max={progress.total} label="用例进度" />}
          <div className="mt-3 space-y-2">
            {results.map((r) => {
              const pct = Math.round(r.score * 100);
              return (
                <div key={r.caseId} className="rounded-lg border border-slate-200 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-800">{r.name}</span>
                    <Badge tone="slate">{r.category}</Badge>
                    <span className="ml-auto text-xs text-slate-400 tabular-nums">{fmtMs(r.totalMs)}</span>
                    <Badge tone={!r.ok ? 'red' : r.passed ? 'green' : pct > 0 ? 'amber' : 'red'}>
                      {!r.ok ? '失败' : `${pct}%`}
                    </Badge>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        !r.ok || pct === 0 ? 'bg-rose-400' : pct >= 80 ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}
                      style={{ width: `${r.ok ? Math.max(2, pct) : 100}%` }}
                    />
                  </div>
                  <div className="mt-1 truncate text-xs text-slate-500" title={r.detail}>
                    {r.detail}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

function CaseItem({
  c,
  checked,
  onToggle,
  result,
  disabled,
}: {
  c: FuncCase;
  checked: boolean;
  onToggle: () => void;
  result?: FuncResult;
  disabled: boolean;
}) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition ${
        checked ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200 hover:bg-slate-50'
      } ${disabled ? 'pointer-events-none opacity-60' : ''}`}
    >
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 accent-indigo-600"
        checked={checked}
        onChange={onToggle}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-medium text-slate-800">{c.name}</span>
          <Badge tone="slate">{c.category}</Badge>
          <Badge tone="sky">权重 {c.weight}</Badge>
          {c.judge && <Badge tone="indigo">主观题</Badge>}
          {result && (
            <Badge tone={!result.ok ? 'red' : result.passed ? 'green' : result.score > 0 ? 'amber' : 'red'}>
              {result.ok ? `${Math.round(result.score * 100)}%` : '失败'}
            </Badge>
          )}
        </div>
        <p className="mt-0.5 text-xs leading-5 text-slate-500">{c.desc}</p>
        {c.turns && (
          <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
            <CheckSquare className="h-3 w-3" /> 多轮对话（{c.turns.length} 轮）
          </p>
        )}
      </div>
    </label>
  );
}
