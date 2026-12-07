// 历史报告页

import { History, Trash2, Eye, Download } from 'lucide-react';
import { exportReport } from '../lib/exportReport';
import { fmtDuration, fmtTime } from '../lib/stats';
import type { Report } from '../types';
import { Badge, Button, Card, EmptyState } from './ui';

export function HistoryTab({
  history,
  onView,
  onDelete,
  onClear,
  currentId,
}: {
  history: Report[];
  onView: (r: Report) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  currentId?: string;
}) {
  if (!history.length) {
    return (
      <EmptyState
        icon={<History className="h-10 w-10" />}
        title="暂无历史记录"
        desc="每次测试完成后，报告会保存在当前浏览器中（最多保留 12 份）。API Key 不会写入历史记录。"
      />
    );
  }

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-800">历史报告</h2>
          <p className="text-xs text-slate-500">保存在本机浏览器，最多 12 份，自动覆盖最旧记录</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClear}>
          <Trash2 className="h-3.5 w-3.5" /> 清空
        </Button>
      </div>

      <div className="divide-y divide-slate-100">
        {history.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-base font-bold text-indigo-600">
              {r.score.grade}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-medium text-slate-800">{r.endpoint.model}</span>
                {r.id === currentId && <Badge tone="indigo">当前查看</Badge>}
                <Badge tone="slate">综合 {r.score.total}</Badge>
                <Badge tone="slate">性能 {r.score.perfScore}</Badge>
                <Badge tone="slate">功能 {r.score.funcScore}</Badge>
              </div>
              <div className="mt-0.5 truncate text-xs text-slate-400">
                {fmtTime(r.createdAt)} · 耗时 {fmtDuration(r.durationMs)} · {r.perf.suites.length} 个性能套件 ·{' '}
                {r.func.results.length} 项功能用例 · {r.endpoint.baseUrl}
              </div>
            </div>
            <div className="flex gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => onView(r)}>
                <Eye className="h-3.5 w-3.5" /> 查看
              </Button>
              <Button variant="ghost" size="sm" onClick={() => exportReport(r, 'html')} title="导出 HTML">
                <Download className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onDelete(r.id)} title="删除">
                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
