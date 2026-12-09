// 报告页：展示完整评测报告并提供导出

import { useState } from 'react';
import { FileCode2, FileJson, FileText, Printer, Rocket } from 'lucide-react';
import { exportReport } from '../lib/exportReport';
import { useT } from '../i18n';
import type { Report } from '../types';
import { ReportDoc } from './ReportDoc';
import { Button, EmptyState, Toggle } from './ui';

export function ReportTab({
  report,
  onRunAll,
  running,
}: {
  report: Report | null;
  onRunAll: () => void;
  running: boolean;
}) {
  const { t } = useT();
  const [showDetails, setShowDetails] = useState(true);

  if (!report) {
    return (
      <EmptyState
        icon={<Rocket className="h-10 w-10" />}
        title={t('report.empty.title')}
        desc={t('report.empty.desc')}
        action={
          <Button onClick={onRunAll} disabled={running}>
            <Rocket className="h-4 w-4" /> {t('action.runAll')}
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <span className="text-sm font-medium text-slate-700">{t('report.export')}</span>
        <Button variant="secondary" size="sm" onClick={() => exportReport(report, 'html')}>
          <FileCode2 className="h-3.5 w-3.5" /> {t('report.exportHtml')}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => exportReport(report, 'md')}>
          <FileText className="h-3.5 w-3.5" /> {t('report.exportMd')}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => exportReport(report, 'json')}>
          <FileJson className="h-3.5 w-3.5" /> {t('report.exportJson')}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5" /> {t('report.print')}
        </Button>
        <div className="ml-auto w-48">
          <Toggle checked={showDetails} onChange={setShowDetails} label={t('report.showDetails')} />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
        <ReportDoc report={report} showDetails={showDetails} />
      </div>
    </div>
  );
}
