// 报告专用样式（同时用于页面内展示与导出的独立 HTML），以 rb- 前缀隔离

export const REPORT_CSS = `
.rb {
  --rb-c1: #4f46e5;
  --rb-c2: #0ea5e9;
  --rb-c3: #f59e0b;
  --rb-c4: #10b981;
  --rb-c5: #ef4444;
  --rb-ink: #0f172a;
  --rb-ink2: #475569;
  --rb-ink3: #94a3b8;
  --rb-line: #e2e8f0;
  --rb-bg: #ffffff;
  --rb-soft: #f8fafc;
  color: var(--rb-ink);
  font-size: 14px;
  line-height: 1.65;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", Roboto, sans-serif;
}
.rb * { box-sizing: border-box; }
.rb-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; flex-wrap: wrap; padding-bottom: 16px; border-bottom: 2px solid var(--rb-ink); }
.rb-title { font-size: 26px; font-weight: 700; letter-spacing: -0.01em; }
.rb-sub { color: var(--rb-ink2); font-size: 13px; margin-top: 4px; }
.rb-meta { display: grid; grid-template-columns: repeat(2, auto); gap: 2px 18px; font-size: 12.5px; color: var(--rb-ink2); text-align: right; }
.rb-meta b { color: var(--rb-ink); font-weight: 600; }
.rb-section { margin-top: 28px; }
.rb-h2 { font-size: 17px; font-weight: 700; display: flex; align-items: center; gap: 8px; margin: 0 0 12px; }
.rb-h2::before { content: ""; width: 4px; height: 16px; border-radius: 2px; background: var(--rb-c1); display: inline-block; }
.rb-h3 { font-size: 14.5px; font-weight: 650; margin: 0 0 4px; }
.rb-desc { color: var(--rb-ink2); font-size: 12.5px; margin: 0 0 12px; }
.rb-card { border: 1px solid var(--rb-line); border-radius: 12px; padding: 16px; background: var(--rb-bg); margin-bottom: 14px; }
.rb-hero { display: flex; gap: 20px; align-items: center; flex-wrap: wrap; border: 1px solid var(--rb-line); border-radius: 14px; padding: 20px; background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%); }
.rb-hero-main { display: flex; align-items: center; gap: 18px; }
.rb-grade { font-size: 44px; font-weight: 800; line-height: 1; color: var(--rb-c1); }
.rb-hero-scores { display: flex; gap: 12px; flex-wrap: wrap; margin-left: auto; }
.rb-pill { border: 1px solid var(--rb-line); background: #fff; border-radius: 10px; padding: 8px 14px; min-width: 108px; }
.rb-pill-label { font-size: 11.5px; color: var(--rb-ink3); }
.rb-pill-value { font-size: 19px; font-weight: 700; font-variant-numeric: tabular-nums; }
.rb-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 10px; margin-bottom: 14px; }
.rb-kpi { border: 1px solid var(--rb-line); border-radius: 10px; padding: 9px 12px; background: var(--rb-soft); }
.rb-kpi-label { font-size: 11.5px; color: var(--rb-ink3); }
.rb-kpi-value { font-size: 16px; font-weight: 650; font-variant-numeric: tabular-nums; margin-top: 2px; }
.rb-kpi-sub { font-size: 11px; color: var(--rb-ink3); }
.rb-table-wrap { overflow-x: auto; margin: 8px 0; }
.rb-table-title { font-size: 12.5px; font-weight: 600; color: var(--rb-ink2); margin: 14px 0 4px; }
.rb-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.rb-table th, .rb-table td { border-bottom: 1px solid var(--rb-line); padding: 7px 10px; text-align: left; white-space: nowrap; }
.rb-table th { background: var(--rb-soft); color: var(--rb-ink2); font-weight: 600; }
.rb-table td.num { text-align: right; font-variant-numeric: tabular-nums; }
.rb-table tr:last-child td { border-bottom: none; }
.rb-notes { margin: 10px 0 0; padding-left: 18px; color: var(--rb-ink2); font-size: 12.5px; }
.rb-notes li { margin: 2px 0; }
.rb-findings { display: grid; gap: 8px; }
.rb-finding { display: flex; gap: 10px; border: 1px solid var(--rb-line); border-left-width: 4px; border-radius: 10px; padding: 10px 14px; background: #fff; }
.rb-finding.good { border-left-color: var(--rb-c4); }
.rb-finding.info { border-left-color: var(--rb-c2); }
.rb-finding.warn { border-left-color: var(--rb-c3); }
.rb-finding.bad { border-left-color: var(--rb-c5); }
.rb-finding-title { font-weight: 650; font-size: 13.5px; }
.rb-finding-detail { color: var(--rb-ink2); font-size: 12.5px; }
.rb-tag { display: inline-block; font-size: 11px; padding: 1px 8px; border-radius: 999px; border: 1px solid var(--rb-line); color: var(--rb-ink2); background: #fff; }
.rb-tag.pass { color: #047857; border-color: #a7f3d0; background: #ecfdf5; }
.rb-tag.partial { color: #b45309; border-color: #fde68a; background: #fffbeb; }
.rb-tag.fail { color: #b91c1c; border-color: #fecaca; background: #fef2f2; }
.rb-chart { margin: 10px 0 4px; }
.rb-chart-title { font-size: 12.5px; font-weight: 600; color: var(--rb-ink2); margin-bottom: 4px; }
.rb-legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 11.5px; color: var(--rb-ink2); margin-bottom: 4px; }
.rb-legend i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 5px; }
.rb-axis { font-size: 10.5px; fill: var(--rb-ink3); }
.rb-grid { stroke: var(--rb-line); stroke-dasharray: 3 3; }
.rb-hbar { display: grid; grid-template-columns: 104px 1fr auto; gap: 12px; align-items: center; font-size: 12.5px; margin: 6px 0; }
.rb-hbar-track { display: block; height: 9px; border-radius: 999px; background: var(--rb-line); overflow: hidden; }
.rb-hbar-fill { display: block; height: 100%; border-radius: 999px; }
.rb-hbar-val { text-align: right; font-variant-numeric: tabular-nums; color: var(--rb-ink2); white-space: nowrap; }
.rb-case { border: 1px solid var(--rb-line); border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; background: #fff; }
.rb-case-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.rb-case-name { font-weight: 650; font-size: 13.5px; }
.rb-pre { background: var(--rb-soft); border: 1px solid var(--rb-line); border-radius: 8px; padding: 9px 11px; font-size: 12px; white-space: pre-wrap; word-break: break-word; max-height: 260px; overflow: auto; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; margin: 6px 0 0; }
.rb-checks { margin: 8px 0 0; padding: 0; list-style: none; font-size: 12.5px; }
.rb-checks li { display: flex; gap: 8px; padding: 2px 0; align-items: baseline; }
.rb-check-ok { color: #047857; font-weight: 700; }
.rb-check-no { color: #b91c1c; font-weight: 700; }
.rb-check-got { color: var(--rb-ink3); font-size: 11.5px; word-break: break-all; }
.rb-label { font-size: 11.5px; color: var(--rb-ink3); margin-top: 8px; }
.rb-foot { margin-top: 28px; padding-top: 12px; border-top: 1px solid var(--rb-line); color: var(--rb-ink3); font-size: 11.5px; }
.rb-muted { color: var(--rb-ink3); }
@media print {
  .rb { font-size: 12px; }
  .rb-card, .rb-case, .rb-finding { break-inside: avoid; }
  .rb-pre { max-height: none; }
}
`;
