// 报告导出：Markdown / 独立 HTML / JSON

import { renderToStaticMarkup } from 'react-dom/server';
import { ReportDoc } from '../components/ReportDoc';
import { REPORT_CSS } from './reportStyles';
import { errorBreakdown, fmtDuration, fmtMs, fmtNum, fmtPct, fmtTime } from './stats';
import type { FuncResult, Report } from '../types';
import { kvvGate } from '../kvv/suites';
import { accGate, accuracyVerdict } from '../acceptance/suites';
import { KVV_OFFICIAL_BASELINES, KVV_REPO_URL } from '../kvv/data';

function statusText(r: FuncResult): string {
  if (!r.ok) return '请求失败';
  if (r.score >= 0.999) return '通过';
  if (r.score >= 0.8) return '基本通过';
  if (r.score > 0) return '部分通过';
  return '未通过';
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
  L.push('# 大模型评测报告', '');
  L.push(`- **模型**：${endpoint.model}`);
  L.push(`- **接口地址**：${endpoint.baseUrl}`);
  L.push(`- **接口格式**：${endpoint.format === 'anthropic' ? 'Anthropic Messages' : 'OpenAI 兼容'}`);
  L.push(`- **API Key**：${endpoint.maskedKey}`);
  L.push(`- **生成时间**：${fmtTime(report.createdAt)}`);
  L.push(`- **测试耗时**：${fmtDuration(report.durationMs)}`);
  L.push(`- **评分标准版本**：${report.standardVersion}`);
  L.push(
    `- **请求参数**：温度 ${endpoint.temperature}，最大输出 ${endpoint.maxTokens} tokens，超时 ${endpoint.timeoutMs} ms，${endpoint.stream ? '流式' : '非流式'}`,
  );
  L.push('');

  // 只跑 KVV 预检时没有性能/功能数据，不输出误导性的 0 分评级
  const hasScored = report.perf.suites.length > 0 || report.func.results.length > 0;
  if (hasScored) {
    L.push('## 综合评分', '');
    L.push(`**综合得分 ${score.total}（评级 ${score.grade}）** —— 性能 ${score.perfScore} 分，功能 ${score.funcScore} 分`, '');
    if (score.perfParts.length) {
      L.push('| 性能分项 | 得分 | 实测值 |', '| --- | --- | --- |');
      for (const p of score.perfParts) L.push(`| ${p.label} | ${p.score} | ${p.value} |`);
      L.push('');
    }
  }

  L.push('## 结论与建议', '');
  for (const f of report.findings) {
    const icon = f.level === 'good' ? '✅' : f.level === 'info' ? 'ℹ️' : f.level === 'warn' ? '⚠️' : '❌';
    L.push(`- ${icon} **${f.title}** —— ${f.detail}`);
  }
  L.push('');

  if (report.kvv?.suites.length) {
    const gate = kvvGate(report.kvv.suites);
    const t = gate.totals;
    L.push('## KVV 契约预检', '');
    L.push(
      `**准入判定：${gate.passed ? '预检通过' : '预检未通过'}** —— ${gate.reason}。`,
      '',
      `思考参数格式 \`${report.kvv.params.thinkMode}\` · 输出上限参数 \`${report.kvv.params.tokenParam}\` · ${
        report.kvv.params.enableThinkingEffort ? '启用' : '未启用'
      } reasoning_effort`,
      '',
    );
    L.push(
      `状态统计：PASS ${t.pass} · FAIL ${t.fail} · SKIP ${t.skip} · BLOCKED ${t.blocked} · INFRA ${t.infra_error}`,
      '',
      '> 状态语义：PASS 断言全部通过；FAIL 可复现的契约断言失败；SKIP 按规则不适用；BLOCKED 外部依赖阻止运行；INFRA 网络或服务端错误导致无法判断。SKIP 与 BLOCKED 都不等于通过。',
      '',
    );
    L.push('| 套件 | 对应 KVV 路径 | PASS | FAIL | SKIP | BLOCKED | INFRA | 耗时 |', '| --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const s of report.kvv.suites) {
      L.push(
        `| ${s.name} | \`${s.source}\` | ${s.counts.pass} | ${s.counts.fail} | ${s.counts.skip} | ${s.counts.blocked} | ${s.counts.infra_error} | ${fmtDuration(s.durationMs)} |`,
      );
    }
    L.push('');
    for (const s of report.kvv.suites) {
      L.push(`### ${s.name} · 明细`, '', `> ${s.desc}`, '');
      L.push('| 状态 | 用例 | 期望 | 实际 | 说明 |', '| --- | --- | --- | --- | --- |');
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
    L.push('### 官方基线对照（K3.1 Pro · thinking effort = max）', '');
    L.push(
      '> 能力 benchmark 需用官方仓库运行（需数据集与数小时 GPU），此处仅列出官方公布的各供应商结果供对照。',
      '',
      '| 供应商 | OCRBench | MMMU Pro Vision | BEAM (1M) | DeepSWE | ToolCall bench |',
      '| --- | --- | --- | --- | --- | --- |',
    );
    for (const p of KVV_OFFICIAL_BASELINES.k31pro.providers) {
      L.push(
        `| ${p.name} | ${p.ocrbench} | ${p.mmmu} | ${p.beam} | ${p.deepswe ?? 'TBD'} | ${p.toolcall} |`,
      );
    }
    L.push('', `数据来源：${KVV_REPO_URL}`, '');
  }

  if (report.acceptance?.suites.length) {
    const acc = report.acceptance;
    const gate = accGate(acc.suites);
    const t = gate.totals;
    L.push('## 供应商接入验收', '');
    L.push(
      `**验收判定：${gate.passed ? '通过' : '未通过'}** —— ${gate.reason}。`,
      '',
      `状态统计：PASS ${t.pass} · FAIL ${t.fail} · SKIP ${t.skip} · MANUAL ${t.manual} · INFRA ${t.infra_error}`,
      '',
      '> 状态语义：PASS 断言通过；FAIL 可复现的失败；SKIP 按规则不适用；MANUAL 供应商策略项需人工确认（不等于通过也不阻塞判定）；INFRA 网络或服务端错误无法判断。',
      '',
    );
    L.push('| 套件 | 清单条目 | PASS | FAIL | SKIP | MANUAL | INFRA | 耗时 |', '| --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const s of acc.suites) {
      L.push(
        `| ${s.name} | ${s.requirement} | ${s.counts.pass} | ${s.counts.fail} | ${s.counts.skip} | ${s.counts.manual} | ${s.counts.infra_error} | ${fmtDuration(s.durationMs)} |`,
      );
    }
    L.push('');
    L.push('### 模型效果验收（Accuracy Results）', '');
    L.push(`> 要求供应商实测与官方结果 ±2%~±4% 浮动视为通过；本次判定容差 ±${acc.accuracyTolerancePct}%。`, '');
    L.push('| 数据集 | 官方结果（%） | 供应商实测（%） | 差值 | 判定 |', '| --- | --- | --- | --- | --- |');
    for (const v of accuracyVerdict(acc.accuracy, acc.accuracyTolerancePct)) {
      L.push(
        `| ${v.dataset} | ${v.official ?? '—'} | ${v.vendor ?? '—'} | ${v.diff == null ? '—' : `±${v.diff}%`} | ${
          v.pass == null ? '待填' : v.pass ? '通过' : '超标'
        } |`,
      );
    }
    L.push('');
    for (const s of acc.suites) {
      L.push(`### ${s.name} · 明细`, '', `> ${s.desc}`, '');
      L.push('| 状态 | 用例 | 期望 | 实际 | 说明 |', '| --- | --- | --- | --- | --- |');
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
    L.push('## 性能测试', '');
    const pp = report.perf.params;
    L.push(
      `> 形态锁定（可复现）：并发级别 ${pp.concurrencyLevels.join('/')}（每级 ${pp.requestsPerLevel} 请求） · QPS 定额 ${pp.qpsTarget}/s（${pp.qpsArrival === 'poisson' ? '泊松突发' : '均匀'}到达，输入 ${fmtNum(pp.qpsInputTokens / 1000)}K/输出 ${pp.qpsOutputTokens} tokens） · SLO TTFT≤${fmtMs(pp.sloTtftMs)} / ITL≤${fmtMs(pp.sloItlMs)} · 上下文阶梯 ${pp.contextLengths.join('/')}`,
      '',
    );
    for (const s of report.perf.suites) {
      L.push(`### ${s.name}`, '', `> ${s.desc}`, '');
      L.push('| 指标 | 数值 |', '| --- | --- |');
      L.push(`| 请求数 / 成功率 | ${s.total.ok}/${s.total.count}（${fmtPct(s.total.successRate, 0)}） |`);
      L.push(`| TTFT P50 / P95 / P99 | ${fmtMs(s.ttft.p50)} / ${fmtMs(s.ttft.p95)} / ${fmtMs(s.ttft.p99)} |`);
      L.push(`| 总耗时 P50 / P95 / 最大 | ${fmtMs(s.total.p50)} / ${fmtMs(s.total.p95)} / ${fmtMs(s.total.max)} |`);
      L.push(`| 解码吞吐 均值 / P50 | ${fmtNum(s.tps.mean)} / ${fmtNum(s.tps.p50)} tok/s |`);
      if (s.itl.ok) {
        L.push(`| ITL P50 / P95 | ${fmtMs(s.itl.p50)} / ${fmtMs(s.itl.p95)} |`);
      }
      if (s.slo) {
        L.push(`| SLO 达标率 | ${fmtPct(s.slo.rate, 0)}（${s.slo.meet}/${s.slo.total}，TTFT≤${fmtMs(s.slo.ttftMs)} 且 ITL≤${fmtMs(s.slo.itlMs)}） |`);
      }
      L.push(`| 套件耗时 | ${fmtDuration(s.durationMs)} |`);
      for (const k of s.kpis ?? []) {
        L.push(`| ${k.label} | ${k.value}${k.sub ? `（${k.sub}）` : ''} |`);
      }
      L.push('');
      for (const t of [s.table, ...(s.tables ?? [])]) {
        if (!t) continue;
        L.push(`**${t.title}**`, '');
        L.push(`| ${t.columns.join(' | ')} |`);
        L.push(`| ${t.columns.map(() => '---').join(' | ')} |`);
        for (const row of t.rows) {
          L.push(`| ${row.map((c) => String(c).replace(/\|/g, '\\|')).join(' | ')} |`);
        }
        L.push('');
      }
      const errs = errorBreakdown(s.records);
      if (errs.length) {
        L.push('**错误分布**', '');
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
    L.push('## 功能测试', '');
    L.push('| 用例 | 维度 | 权重 | 得分 | 耗时 | 结果 |', '| --- | --- | --- | --- | --- | --- |');
    for (const r of report.func.results) {
      L.push(
        `| ${r.name} | ${r.category} | ${r.weight} | ${Math.round(r.score * 100)}% | ${fmtMs(r.totalMs)} | ${statusText(r)} |`,
      );
    }
    L.push('', '### 用例明细', '');
    for (const r of report.func.results) {
      L.push(`#### ${r.name}（${r.category}，${statusText(r)}，${Math.round(r.score * 100)}%）`, '');
      L.push(`> ${r.desc}`, '');
      L.push('**提示词**', '', '```', r.prompt.slice(0, 1500), '```', '');
      r.outputs.forEach((o, i) => {
        L.push(`**模型输出${r.outputs.length > 1 ? `（第 ${i + 1} 轮）` : ''}**`, '', '```', (o || '(空)').slice(0, 3000), '```', '');
      });
      if (r.toolCalls.length) {
        L.push('**工具调用**', '', '```json', JSON.stringify(r.toolCalls, null, 2), '```', '');
      }
      if (r.error) L.push(`**错误**：${r.error}`, '');
      if (r.checks.length) {
        for (const c of r.checks) {
          L.push(`- ${c.ok ? '✓' : '✕'} ${c.label}${c.got ? `（实际：${c.got.slice(0, 120)}）` : ''}`);
        }
        L.push('');
      }
      if (r.judgeNote) L.push(`- 裁判模型：${r.judgeNote}`, '');
    }
  }

  L.push('---', '', `由 LLM Bench v${report.appVersion} 生成，报告 ID ${report.id}`);
  return L.join('\n');
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
}

export function toHtml(report: Report): string {
  const body = renderToStaticMarkup(<ReportDoc report={report} showDetails />);
  const title = `大模型评测报告 - ${report.endpoint.model}`;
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
