// 历史报告页

import { History, Trash2, Eye, Download } from 'lucide-react';
import { exportReport } from '../lib/exportReport';
import { fmtDuration, fmtTime } from '../lib/stats';
import { useT } from '../i18n';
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
  const { t } = useT();
  if (!history.length) {
    return (
      <EmptyState
        icon={<History className="h-10 w-10" />}
        title={t('history.empty.title')}
        desc={t('history.empty.desc')}
      />
    );
  }

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-800">{t('history.title')}</h2>
          <p className="text-xs text-slate-500">{t('history.subtitle')}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClear}>
          <Trash2 className="h-3.5 w-3.5" /> {t('history.clear')}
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
                {r.id === currentId && <Badge tone="indigo">{t('history.current')}</Badge>}
                <Badge tone="slate">{t('history.scoreTotal', { n: r.score.total })}</Badge>
                <Badge tone="slate">{t('history.scorePerf', { n: r.score.perfScore })}</Badge>
                <Badge tone="slate">{t('history.scoreFunc', { n: r.score.funcScore })}</Badge>
              </div>
              <div className="mt-0.5 truncate text-xs text-slate-400">
                {t('history.meta', {
                  time: fmtTime(r.createdAt),
                  duration: fmtDuration(r.durationMs),
                  perfCount: r.perf.suites.length,
                  funcCount: r.func.results.length,
                  baseUrl: r.endpoint.baseUrl,
                })}
              </div>
            </div>
            <div className="flex gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => onView(r)}>
                <Eye className="h-3.5 w-3.5" /> {t('history.view')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => exportReport(r, 'html')} title={t('history.exportHtml')}>
                <Download className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onDelete(r.id)} title={t('history.delete')}>
                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
