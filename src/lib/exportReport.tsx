// 报告导出：Markdown / 独立 HTML / JSON

import { renderToStaticMarkup } from 'react-dom/server';
import { ReportDoc } from '../components/ReportDoc';
import { REPORT_CSS } from './reportStyles';
import { errorBreakdown, fmtDuration, fmtMs, fmtNum, fmtPct, fmtTime } from './stats';
import type { FuncResult, Report } from '../types';
import { kvvGate } from '../kvv/suites';
import { accGate, accuracyVerdict } from '../acceptance/suites';
import { KVV_OFFICIAL_BASELINES, KVV_REPO_URL } from '../kvv/data';
import { t, I18nProvider } from '../i18n';

function statusText(r: FuncResult): string {
  if (!r.ok) return t('rd.verdict.reqFail');
  if (r.score >= 0.999) return t('rd.verdict.pass');
  if (r.score >= 0.8) return t('rd.verdict.basic');
  if (r.score > 0) return t('rd.verdict.partial');
  return t('rd.verdict.fail');
}

export function reportFileName(report: Report, ext: string): string {
  const d = new Date(report.createdAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(
    d.getMinutes(),
  )}`;
  const model = report.endpoint.model.replace(/[^\w.-]+/g, '_');
  return `llm-report-${model}-${stamp}.${ext}`;
}

export function toMarkdown(report: Report): string {
  const { endpoint, score } = report;
  const L: string[] = [];
  L.push(t('ex.title'), '');
  L.push(`- **${t('ex.model')}**：${endpoint.model}`);
  L.push(`- **${t('ex.baseUrl')}**：${endpoint.baseUrl}`);
  L.push(`- **${t('ex.format')}**：${endpoint.format === 'anthropic' ? 'Anthropic Messages' : t('ex.formatOpenai')}`);
  L.push(`- **${t('rd.apiKey')}**：${endpoint.maskedKey}`);
  L.push(`- **${t('ex.genTime')}**：${fmtTime(report.createdAt)}`);
  L.push(`- **${t('ex.duration')}**：${fmtDuration(report.durationMs)}`);
  L.push(`- **${t('ex.stdVersion')}**：${report.standardVersion}`);
  L.push(
    `- **${t('ex.reqParams')}**：${t('ex.reqParamsVal', { temp: endpoint.temperature, max: endpoint.maxTokens, timeout: endpoint.timeoutMs, stream: endpoint.stream ? t('ex.stream') : t('ex.nonStream') })}`,
  );
  L.push('');

  // 只跑 KVV 预检时没有性能/功能数据，不输出误导性的 0 分评级
  const hasScored = report.perf.suites.length > 0 || report.func.results.length > 0;
  if (hasScored) {
    L.push(t('ex.scoreTitle'), '');
    L.push(t('ex.scoreSummary', { total: score.total, grade: score.grade, perf: score.perfScore, func: score.funcScore }), '');
    if (score.perfParts.length) {
      L.push(t('ex.perfPartTable'), '| --- | --- | --- |');
      for (const p of score.perfParts) L.push(`| ${p.label} | ${p.score} | ${p.value} |`);
      L.push('');
    }
  }

  L.push(t('ex.findings'), '');
  for (const f of report.findings) {
    const icon = f.level === 'good' ? '✅' : f.level === 'info' ? 'ℹ️' : f.level === 'warn' ? '⚠️' : '❌';
    L.push(`- ${icon} **${f.title}** —— ${f.detail}`);
  }
  L.push('');

  if (report.kvv?.suites.length) {
    const gate = kvvGate(report.kvv.suites);
    const tt = gate.totals;
    L.push(t('ex.kvvTitle'), '');
    L.push(
      t('ex.kvvGate', { verdict: gate.passed ? t('ex.kvvGatePass') : t('ex.kvvGateFail'), reason: gate.reason }),
      '',
      t('ex.kvvParams', { thinkMode: report.kvv.params.thinkMode, tokenParam: report.kvv.params.tokenParam, effort: report.kvv.params.enableThinkingEffort ? t('ex.effortOn') : t('ex.effortOff') }),
      '',
    );
    L.push(
      t('ex.statusStats', { pass: tt.pass, fail: tt.fail, skip: tt.skip, blocked: tt.blocked, infra: tt.infra_error }),
      '',
      '> ' + t('rd.kvv.statusSemantics'),
      '',
    );
    L.push(t('ex.kvvTable'), '| --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const s of report.kvv.suites) {
      L.push(
        `| ${t('kvvSuite.' + s.id + '.name')} | \`${s.source}\` | ${s.counts.pass} | ${s.counts.fail} | ${s.counts.skip} | ${s.counts.blocked} | ${s.counts.infra_error} | ${fmtDuration(s.durationMs)} |`,
      );
    }
    L.push('');
    for (const s of report.kvv.suites) {
      L.push(`### ${t('kvvSuite.' + s.id + '.name')} · ${t('ex.details')}`, '', `> ${t('kvvSuite.' + s.id + '.desc')}`, '');
      L.push(t('ex.checkTable'), '| --- | --- | --- | --- | --- |');
      for (const c of s.checks) {
        const cell = (v?: string) => (v ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 300);
        L.push(
          `| ${c.status.toUpperCase()} | ${cell(c.name)} | ${cell(c.expect)} | ${cell(c.got)} | ${cell(c.detail)} |`,
        );
      }
      L.push('');
      for (const n of s.notes) L.push(`- ${n}`);
      if (s.notes.length) L.push('');
    }
    L.push(t('ex.kvvBaselineTitle'), '');
    L.push(
      t('ex.kvvBaselineNote'),
      '',
      t('ex.kvvBaselineTable'),
      '| --- | --- | --- | --- | --- | --- |',
    );
    for (const p of KVV_OFFICIAL_BASELINES.k31pro.providers) {
      L.push(
        `| ${p.name} | ${p.ocrbench} | ${p.mmmu} | ${p.beam} | ${p.deepswe ?? 'TBD'} | ${p.toolcall} |`,
      );
    }
    L.push('', t('ex.dataSource', { url: KVV_REPO_URL }), '');
  }

  if (report.acceptance?.suites.length) {
    const acc = report.acceptance;
    const gate = accGate(acc.suites);
    const tt = gate.totals;
    L.push(t('ex.accTitle'), '');
    L.push(
      t('ex.accGate', { verdict: gate.passed ? t('ex.accGatePass') : t('ex.accGateFail'), reason: gate.reason }),
      '',
      t('ex.statusStatsAcc', { pass: tt.pass, fail: tt.fail, skip: tt.skip, manual: tt.manual, infra: tt.infra_error }),
      '',
      '> ' + t('rd.acc.statusSemantics'),
      '',
    );
    L.push(t('ex.accTable'), '| --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const s of acc.suites) {
      L.push(
        `| ${t('accSuite.' + s.id + '.name')} | ${t('accSuite.' + s.id + '.req')} | ${s.counts.pass} | ${s.counts.fail} | ${s.counts.skip} | ${s.counts.manual} | ${s.counts.infra_error} | ${fmtDuration(s.durationMs)} |`,
      );
    }
    L.push('');
    L.push(t('ex.accAccuracyTitle'), '');
    L.push(t('ex.accAccuracyNote', { pct: acc.accuracyTolerancePct }), '');
    L.push(t('ex.accAccuracyTable'), '| --- | --- | --- | --- | --- |');
    for (const v of accuracyVerdict(acc.accuracy, acc.accuracyTolerancePct)) {
      L.push(
        `| ${v.dataset} | ${v.official ?? '—'} | ${v.vendor ?? '—'} | ${v.diff == null ? '—' : `±${v.diff}%`} | ${
          v.pass == null ? t('rd.acc.verdictPending') : v.pass ? t('rd.acc.verdictPass') : t('rd.acc.verdictFail')
        } |`,
      );
    }
    L.push('');
    for (const s of acc.suites) {
      L.push(`### ${t('accSuite.' + s.id + '.name')} · ${t('ex.details')}`, '', `> ${t('accSuite.' + s.id + '.desc')}`, '');
      L.push(t('ex.checkTable'), '| --- | --- | --- | --- | --- |');
      for (const c of s.checks) {
        const cell = (v?: string) => (v ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 300);
        L.push(
          `| ${c.status.toUpperCase()} | ${cell(c.name)} | ${cell(c.expect)} | ${cell(c.got)} | ${cell(c.detail)} |`,
        );
      }
      L.push('');
      for (const n of s.notes) L.push(`- ${n}`);
      if (s.notes.length) L.push('');
    }
  }

  if (report.perf.suites.length) {
    L.push(t('ex.perfTitle'), '');
    const pp = report.perf.params;
    L.push(
      t('ex.shapeLock', { levels: pp.concurrencyLevels.join('/'), perLevel: pp.requestsPerLevel, qps: pp.qpsTarget, arrival: pp.qpsArrival === 'poisson' ? t('ex.arrivalPoisson') : t('ex.arrivalUniform'), input: fmtNum(pp.qpsInputTokens / 1000), output: pp.qpsOutputTokens, sloTtft: fmtMs(pp.sloTtftMs), sloItl: fmtMs(pp.sloItlMs), ctx: pp.contextLengths.join('/') }),
      '',
    );
    for (const s of report.perf.suites) {
      L.push(`### ${t('suite.' + s.id + '.name')}`, '', `> ${t('suite.' + s.id + '.desc')}`, '');
      L.push(t('ex.metricTable'), '| --- | --- |');
      L.push(`| ${t('ex.countSr')} | ${s.total.ok}/${s.total.count}（${fmtPct(s.total.successRate, 0)}） |`);
      L.push(`| TTFT P50 / P95 / P99 | ${fmtMs(s.ttft.p50)} / ${fmtMs(s.ttft.p95)} / ${fmtMs(s.ttft.p99)} |`);
      L.push(`| ${t('ex.totalP')} | ${fmtMs(s.total.p50)} / ${fmtMs(s.total.p95)} / ${fmtMs(s.total.max)} |`);
      L.push(`| ${t('ex.tpsP')} | ${fmtNum(s.tps.mean)} / ${fmtNum(s.tps.p50)} tok/s |`);
      if (s.itl.ok) {
        L.push(`| ITL P50 / P95 | ${fmtMs(s.itl.p50)} / ${fmtMs(s.itl.p95)} |`);
      }
      if (s.slo) {
        L.push(`| ${t('ex.slo')} | ${fmtPct(s.slo.rate, 0)}（${s.slo.meet}/${s.slo.total}，TTFT≤${fmtMs(s.slo.ttftMs)} 且 ITL≤${fmtMs(s.slo.itlMs)}） |`);
      }
      L.push(`| ${t('ex.suiteDuration')} | ${fmtDuration(s.durationMs)} |`);
      for (const k of s.kpis ?? []) {
        L.push(`| ${k.label} | ${k.value}${k.sub ? `（${k.sub}）` : ''} |`);
      }
      L.push('');
      for (const tbl of [s.table, ...(s.tables ?? [])]) {
        if (!tbl) continue;
        L.push(`**${tbl.title}**`, '');
        L.push(`| ${tbl.columns.join(' | ')} |`);
        L.push(`| ${tbl.columns.map(() => '---').join(' | ')} |`);
        for (const row of tbl.rows) {
          L.push(`| ${row.map((c) => String(c).replace(/\|/g, '\\|')).join(' | ')} |`);
        }
        L.push('');
      }
      const errs = errorBreakdown(s.records);
      if (errs.length) {
        L.push(t('ex.errDist'), '');
        for (const e of errs) L.push(`- ${e.label} × ${e.count}`);
        L.push('');
      }
      if (s.notes.length) {
        for (const n of s.notes) L.push(`- ${n}`);
        L.push('');
      }
    }
  }

  if (report.func.results.length) {
    L.push(t('ex.funcTitle'), '');
    L.push(t('ex.funcTable'), '| --- | --- | --- | --- | --- | --- |');
    for (const r of report.func.results) {
      L.push(
        `| ${r.name} | ${t('funcCat.' + r.category)} | ${r.weight} | ${Math.round(r.score * 100)}% | ${fmtMs(r.totalMs)} | ${statusText(r)} |`,
      );
    }
    L.push('', t('ex.caseDetails'), '');
    for (const r of report.func.results) {
      L.push(`#### ${r.name}（${t('funcCat.' + r.category)}，${statusText(r)}，${Math.round(r.score * 100)}%）`, '');
      L.push(`> ${r.desc}`, '');
      L.push(t('ex.prompt'), '', '```', r.prompt.slice(0, 1500), '```', '');
      r.outputs.forEach((o, i) => {
        L.push(r.outputs.length > 1 ? t('ex.outputTurn', { n: i + 1 }) : t('ex.output'), '', '```', (o || t('rd.func.empty')).slice(0, 3000), '```', '');
      });
      if (r.toolCalls.length) {
        L.push(t('ex.toolCalls'), '', '```json', JSON.stringify(r.toolCalls, null, 2), '```', '');
      }
      if (r.error) L.push(`${t('ex.error')}：${r.error}`, '');
      if (r.checks.length) {
        for (const c of r.checks) {
          L.push(`- ${c.ok ? '✓' : '✕'} ${c.label}${c.got ? `（${t('ex.got')}${c.got.slice(0, 120)}）` : ''}`);
        }
        L.push('');
      }
      if (r.judgeNote) L.push(`- ${t('ex.judge')}${r.judgeNote}`, '');
    }
  }

  L.push('---', '', t('ex.foot', { v: report.appVersion, id: report.id }));
  return L.join('\n');
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
}

export function toHtml(report: Report): string {
  // renderToStaticMarkup 是独立 React 树，必须自带 I18nProvider，
  // 否则 useT() 落到默认 context（t 为恒等函数），导出内容全是原始 key
  const body = renderToStaticMarkup(
    <I18nProvider>
      <ReportDoc report={report} showDetails />
    </I18nProvider>,
  );
  const title = t('ex.fileTitle', { model: report.endpoint.model });
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
${REPORT_CSS}
body { margin: 0; background: #f1f5f9; }
.wrap { max-width: 980px; margin: 0 auto; padding: 36px 28px 48px; background: #fff; min-height: 100vh; }
@media print { body { background: #fff; } .wrap { padding: 0; max-width: none; } }
</style>
</head>
<body>
<div class="wrap">
${body}
</div>
</body>
</html>`;
}

export function toJson(report: Report): string {
  return JSON.stringify(report, null, 2);
}

export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportReport(report: Report, format: 'md' | 'html' | 'json'): void {
  if (format === 'md') {
    downloadFile(reportFileName(report, 'md'), toMarkdown(report), 'text/markdown');
  } else if (format === 'html') {
    downloadFile(reportFileName(report, 'html'), toHtml(report), 'text/html');
  } else {
    downloadFile(reportFileName(report, 'json'), toJson(report), 'application/json');
  }
}
