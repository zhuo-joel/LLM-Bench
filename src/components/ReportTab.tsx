// 报告页：展示完整评测报告并提供导出

import { useState } from 'react';
import { FileCode2, FileJson, FileText, Printer, Rocket } from 'lucide-react';
import { exportReport } from '../lib/exportReport';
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
  const [showDetails, setShowDetails] = useState(true);

  if (!report) {
    return (
      <EmptyState
        icon={<Rocket className="h-10 w-10" />}
        title="还没有评测报告"
        desc="在「性能测试」或「功能测试」中运行测试，或直接点击下方按钮执行一次完整评测（性能 + 功能），完成后会自动生成报告。"
        action={
          <Button onClick={onRunAll} disabled={running}>
            <Rocket className="h-4 w-4" /> 运行完整评测
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <span className="text-sm font-medium text-slate-700">导出报告</span>
        <Button variant="secondary" size="sm" onClick={() => exportReport(report, 'html')}>
          <FileCode2 className="h-3.5 w-3.5" /> HTML（独立文件）
        </Button>
        <Button variant="secondary" size="sm" onClick={() => exportReport(report, 'md')}>
          <FileText className="h-3.5 w-3.5" /> Markdown
        </Button>
        <Button variant="secondary" size="sm" onClick={() => exportReport(report, 'json')}>
          <FileJson className="h-3.5 w-3.5" /> JSON（原始数据）
        </Button>
        <Button variant="secondary" size="sm" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5" /> 打印 / 存为 PDF
        </Button>
        <div className="ml-auto w-48">
          <Toggle checked={showDetails} onChange={setShowDetails} label="显示用例明细" />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
        <ReportDoc report={report} showDetails={showDetails} />
      </div>
    </div>
  );
}
