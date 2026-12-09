// 评测报告文档：页面内展示与导出 HTML 共用同一组件

import { errorBreakdown, fmtDuration, fmtMs, fmtNum, fmtPct, fmtTime } from '../lib/stats';
import type { FuncResult, PerfSuiteResult, Report } from '../types';
import { kvvGate } from '../kvv/suites';
import type { KvvStatus } from '../kvv/suites';
import { accGate, accuracyVerdict } from '../acceptance/suites';
import type { AccStatus } from '../acceptance/suites';
import { KVV_OFFICIAL_BASELINES, KVV_REPO_URL } from '../kvv/data';
import { BarGroup, Histogram, HBars, LineChart, ScoreDonut } from './Charts';

function clip(text: string, n: number): string {
  if (!text) return '';
  return text.length > n ? `${text.slice(0, n)}\n…（内容较长已截断，完整数据见 JSON 导出）` : text;
}

function statusOf(r: FuncResult): { cls: string; text: string } {
  if (!r.ok) return { cls: 'fail', text: '请求失败' };
  if (r.score >= 0.999) return { cls: 'pass', text: '通过' };
  if (r.score >= 0.8) return { cls: 'pass', text: '基本通过' };
  if (r.score > 0) return { cls: 'partial', text: '部分通过' };
  return { cls: 'fail', text: '未通过' };
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rb-kpi">
      <div className="rb-kpi-label">{label}</div>
      <div className="rb-kpi-value">{value}</div>
      {sub && <div className="rb-kpi-sub">{sub}</div>}
    </div>
  );
}

function SuiteBlock({ suite }: { suite: PerfSuiteResult }) {
  const okRecords = suite.records.filter((r) => r.ok);
  const ttftValues = okRecords.map((r) => r.ttftMs).filter((v): v is number => v != null);
  const errs = errorBreakdown(suite.records);
  const latencySeries = (suite.series ?? []).filter((s) => s.unit === 'ms');
  const otherSeries = (suite.series ?? []).filter((s) => s.unit !== 'ms');

  return (
    <div className="rb-card">
      <h3 className="rb-h3">{suite.name}</h3>
      <p className="rb-desc">{suite.desc}</p>

      <div className="rb-kpis">
        <Kpi
          label="请求数 / 成功率"
          value={`${suite.total.ok}/${suite.total.count}`}
          sub={fmtPct(suite.total.successRate, 0)}
        />
        <Kpi label="TTFT P50" value={fmtMs(suite.ttft.p50)} sub={`均值 ${fmtMs(suite.ttft.mean)}`} />
        <Kpi label="TTFT P95" value={fmtMs(suite.ttft.p95)} sub={`P99 ${fmtMs(suite.ttft.p99)}`} />
        <Kpi label="总耗时 P50" value={fmtMs(suite.total.p50)} sub={`均值 ${fmtMs(suite.total.mean)}`} />
        <Kpi label="总耗时 P95" value={fmtMs(suite.total.p95)} sub={`最大 ${fmtMs(suite.total.max)}`} />
        <Kpi
          label="解码吞吐"
          value={suite.tps.ok ? `${fmtNum(suite.tps.mean)} tok/s` : '—'}
          sub={suite.tps.ok ? `P50 ${fmtNum(suite.tps.p50)}` : undefined}
        />
        <Kpi
          label="ITL P50"
          value={suite.itl.ok ? fmtMs(suite.itl.p50) : '—'}
          sub={suite.itl.ok ? `P95 ${fmtMs(suite.itl.p95)}` : '非流式无法测量'}
        />
        {suite.slo && (
          <Kpi
            label="SLO 达标率"
            value={fmtPct(suite.slo.rate, 0)}
            sub={`TTFT≤${fmtMs(suite.slo.ttftMs)} 且 ITL≤${fmtMs(suite.slo.itlMs)}`}
          />
        )}
        <Kpi label="套件耗时" value={fmtDuration(suite.durationMs)} />
        {(suite.kpis ?? []).map((k) => (
          <Kpi key={k.label} label={k.label} value={k.value} sub={k.sub} />
        ))}
      </div>

      {suite.table && (
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                {suite.table.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {suite.table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j} className={typeof cell === 'number' ? 'num' : undefined}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(suite.tables ?? []).map((t) => (
        <div className="rb-table-wrap" key={t.title}>
          <div className="rb-table-title">{t.title}</div>
          <table className="rb-table">
            <thead>
              <tr>
                {t.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j} className={typeof cell === 'number' ? 'num' : undefined}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {(suite.charts ?? []).map((c) => (
        <BarGroup
          key={c.title}
          title={c.title}
          unit={c.unit}
          categories={c.categories}
          series={c.series}
          height={200}
        />
      ))}

      {latencySeries.length > 0 &&
        (suite.id === 'baseline' ? (
          <LineChart
            title="逐请求延迟"
            unit="ms"
            labels={latencySeries[0].points.map((p) => p.x)}
            series={latencySeries.map((s) => ({ name: s.name, values: s.points.map((p) => p.y) }))}
          />
        ) : (
          <BarGroup
            title="各并发级别延迟"
            unit="ms"
            categories={latencySeries[0].points.map((p) => p.x)}
            series={latencySeries.map((s) => ({ name: s.name, values: s.points.map((p) => p.y) }))}
          />
        ))}

      {otherSeries.map((s) => (
        <BarGroup
          key={s.name}
          title={s.name}
          unit={s.unit}
          categories={s.points.map((p) => p.x)}
          series={[{ name: s.name, values: s.points.map((p) => p.y) }]}
          height={170}
        />
      ))}

      {ttftValues.length >= 4 && (
        <Histogram title="首 token 延迟分布" unit="ms" values={ttftValues} />
      )}

      {errs.length > 0 && (
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>错误类型</th>
                <th>次数</th>
              </tr>
            </thead>
            <tbody>
              {errs.map((e) => (
                <tr key={e.label}>
                  <td style={{ whiteSpace: 'normal' }}>{e.label}</td>
                  <td className="num">{e.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {suite.notes.length > 0 && (
        <ul className="rb-notes">
          {suite.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FuncSection({ results, showDetails }: { results: FuncResult[]; showDetails: boolean }) {
  const byCat = new Map<string, { sum: number; w: number }>();
  for (const r of results) {
    const cur = byCat.get(r.category) ?? { sum: 0, w: 0 };
    cur.sum += r.score * r.weight;
    cur.w += r.weight;
    byCat.set(r.category, cur);
  }
  const catItems = [...byCat.entries()].map(([label, v]) => ({
    label,
    value: Math.round((v.sum / Math.max(1e-9, v.w)) * 100),
    max: 100,
    suffix: '%',
  }));

  return (
    <section className="rb-section">
      <h2 className="rb-h2">功能测试</h2>
      <div className="rb-card">
        <h3 className="rb-h3">各维度得分</h3>
        <HBars items={catItems} />
      </div>

      <div className="rb-card">
        <h3 className="rb-h3">用例汇总</h3>
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>用例</th>
                <th>维度</th>
                <th>权重</th>
                <th>得分</th>
                <th>耗时</th>
                <th>结果</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => {
                const st = statusOf(r);
                return (
                  <tr key={r.caseId}>
                    <td>{r.name}</td>
                    <td>{r.category}</td>
                    <td className="num">{r.weight}</td>
                    <td className="num">{Math.round(r.score * 100)}%</td>
                    <td className="num">{fmtMs(r.totalMs)}</td>
                    <td>
                      <span className={`rb-tag ${st.cls}`}>{st.text}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showDetails && (
        <>
          <h3 className="rb-h3" style={{ marginTop: 18 }}>
            用例明细
          </h3>
          {results.map((r) => {
            const st = statusOf(r);
            return (
              <div className="rb-case" key={r.caseId}>
                <div className="rb-case-head">
                  <span className="rb-case-name">{r.name}</span>
                  <span className="rb-tag">{r.category}</span>
                  <span className={`rb-tag ${st.cls}`}>{st.text}</span>
                  <span className="rb-muted">
                    权重 {r.weight} · 得分 {Math.round(r.score * 100)}% · 耗时 {fmtMs(r.totalMs)}
                    {r.ttftMs != null ? ` · TTFT ${fmtMs(r.ttftMs)}` : ''}
                  </span>
                </div>
                <p className="rb-desc" style={{ marginTop: 6 }}>
                  {r.desc}
                </p>
                <div className="rb-label">提示词</div>
                <pre className="rb-pre">{clip(r.prompt, 1500)}</pre>
                {r.outputs.map((o, i) => (
                  <div key={i}>
                    <div className="rb-label">
                      模型输出{r.outputs.length > 1 ? `（第 ${i + 1} 轮）` : ''}
                    </div>
                    <pre className="rb-pre">{clip(o || '(空)', 3000)}</pre>
                  </div>
                ))}
                {r.toolCalls.length > 0 && (
                  <>
                    <div className="rb-label">工具调用</div>
                    <pre className="rb-pre">{JSON.stringify(r.toolCalls, null, 2)}</pre>
                  </>
                )}
                {r.error && (
                  <div className="rb-label" style={{ color: 'var(--rb-c5)' }}>
                    错误：{r.error}
                  </div>
                )}
                {r.checks.length > 0 && (
                  <ul className="rb-checks">
                    {r.checks.map((c, i) => (
                      <li key={i}>
                        <span className={c.ok ? 'rb-check-ok' : 'rb-check-no'}>{c.ok ? '✓' : '✕'}</span>
                        <span>{c.label}</span>
                        {c.got !== undefined && c.got !== '' && (
                          <span className="rb-check-got">实际：{clip(c.got, 160)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {r.judgeNote && <div className="rb-label">裁判模型：{r.judgeNote}</div>}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}

function KvvSection({
  kvv,
  showDetails,
}: {
  kvv: NonNullable<Report['kvv']>;
  showDetails: boolean;
}) {
  const gate = kvvGate(kvv.suites);
  const t = gate.totals;
  const statusText: Record<KvvStatus, string> = {
    pass: 'PASS',
    fail: 'FAIL',
    skip: 'SKIP',
    blocked: 'BLOCKED',
    infra_error: 'INFRA',
  };

  return (
    <section className="rb-section">
      <h2 className="rb-h2">KVV 契约预检</h2>
      <p className="rb-desc">
        复刻 Moonshot 开源的 Kimi Vendor Verifier 预检层。思考参数格式{' '}
        <b>{kvv.params.thinkMode}</b> · 输出上限参数 <b>{kvv.params.tokenParam}</b> ·{' '}
        {kvv.params.enableThinkingEffort ? '启用 reasoning_effort' : '未启用 reasoning_effort'}。
        预检用于确认接口按同一套协议工作；不通过时能力分数不具备横向可比性。
      </p>

      <div className="rb-card">
        <div
          className="rb-kpi"
          style={{
            borderLeft: `4px solid ${gate.passed ? 'var(--rb-c1)' : 'var(--rb-c5)'}`,
          }}
        >
          <div className="rb-kpi-label">准入判定</div>
          <div className="rb-kpi-value">
            {gate.passed ? '预检通过' : '预检未通过'}
          </div>
          <div className="rb-kpi-sub">{gate.reason}</div>
        </div>
        <div className="rb-kpis" style={{ marginTop: 10 }}>
          {(['pass', 'fail', 'skip', 'blocked', 'infra_error'] as KvvStatus[]).map((k) => (
            <Kpi key={k} label={statusText[k]} value={String(t[k])} />
          ))}
        </div>
        <p className="rb-desc" style={{ marginTop: 8 }}>
          状态语义：PASS 断言全部通过；FAIL 可复现的契约断言失败；SKIP 按规则不适用；BLOCKED
          外部依赖阻止运行；INFRA 网络或服务端错误导致无法判断。SKIP 与 BLOCKED 都不等于通过。
        </p>
      </div>

      <div className="rb-card">
        <h3 className="rb-h3">各套件结果</h3>
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>套件</th>
                <th>对应 KVV 路径</th>
                <th>PASS</th>
                <th>FAIL</th>
                <th>SKIP</th>
                <th>BLOCKED</th>
                <th>INFRA</th>
                <th>耗时</th>
              </tr>
            </thead>
            <tbody>
              {kvv.suites.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: 11 }}>{s.source}</td>
                  <td className="num">{s.counts.pass}</td>
                  <td className="num">{s.counts.fail}</td>
                  <td className="num">{s.counts.skip}</td>
                  <td className="num">{s.counts.blocked}</td>
                  <td className="num">{s.counts.infra_error}</td>
                  <td className="num">{fmtDuration(s.durationMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showDetails &&
        kvv.suites.map((s) => (
          <div className="rb-card" key={s.id}>
            <h3 className="rb-h3">{s.name} · 明细</h3>
            <p className="rb-desc">{s.desc}</p>
            <div className="rb-table-wrap">
              <table className="rb-table">
                <thead>
                  <tr>
                    <th>状态</th>
                    <th>用例</th>
                    <th>期望</th>
                    <th>实际</th>
                    <th>说明</th>
                  </tr>
                </thead>
                <tbody>
                  {s.checks.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <span className={`rb-tag ${kvvTagClass(c.status)}`}>
                          {statusText[c.status]}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'normal' }}>{c.name}</td>
                      <td style={{ whiteSpace: 'normal' }}>{c.expect ?? ''}</td>
                      <td style={{ whiteSpace: 'normal' }}>{c.got ?? ''}</td>
                      <td style={{ whiteSpace: 'normal' }}>{clip(c.detail, 400)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {s.notes.length > 0 && (
              <ul className="rb-notes">
                {s.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}
          </div>
        ))}

      <div className="rb-card">
        <h3 className="rb-h3">官方基线对照（K3.1 Pro · thinking effort = max）</h3>
        <p className="rb-desc">
          能力 benchmark 需用官方仓库运行（需数据集与数小时 GPU），此处仅列出官方公布的各供应商结果供对照。
          同一模型在不同供应商上的差异，正说明「权重开源不等于跑得对」。
        </p>
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>供应商</th>
                <th>OCRBench</th>
                <th>MMMU Pro Vision</th>
                <th>BEAM (1M)</th>
                <th>DeepSWE</th>
                <th>ToolCall bench</th>
              </tr>
            </thead>
            <tbody>
              {KVV_OFFICIAL_BASELINES.k31pro.providers.map((p) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td className="num">{p.ocrbench}</td>
                  <td className="num">{p.mmmu}</td>
                  <td className="num">{p.beam}</td>
                  <td className="num">{p.deepswe ?? 'TBD'}</td>
                  <td className="num">{p.toolcall}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="rb-desc" style={{ marginTop: 6 }}>
          数据来源：{KVV_REPO_URL}（README 公布的 K3.1 Pro 结果）。
        </p>
      </div>
    </section>
  );
}

function kvvTagClass(status: KvvStatus): string {
  if (status === 'pass') return 'pass';
  if (status === 'fail') return 'fail';
  if (status === 'skip') return '';
  return 'partial';
}

const ACC_STATUS_TEXT: Record<AccStatus, string> = {
  pass: 'PASS',
  fail: 'FAIL',
  skip: 'SKIP',
  manual: 'MANUAL',
  infra_error: 'INFRA',
};

function accTagClass(status: AccStatus): string {
  if (status === 'pass') return 'pass';
  if (status === 'fail') return 'fail';
  if (status === 'skip') return '';
  return 'partial';
}

function AcceptanceSection({
  acceptance,
  showDetails,
}: {
  acceptance: NonNullable<Report['acceptance']>;
  showDetails: boolean;
}) {
  const gate = accGate(acceptance.suites);
  const t = gate.totals;
  const verdicts = accuracyVerdict(acceptance.accuracy, acceptance.accuracyTolerancePct);

  return (
    <section className="rb-section">
      <h2 className="rb-h2">供应商接入验收</h2>
      <p className="rb-desc">
        覆盖统一验收清单的能力验收部分：鉴权与安全、错误信息返回、返回内容正确性、结构化输出、
        工具调用、usage 结构体、多轮对话、思考开关与 EOS 抑制、Cache、多模态、联网搜索、mid-system，
        以及供应商策略人工确认项。MANUAL 不等于通过，也不阻塞判定。
      </p>

      <div className="rb-card">
        <div
          className="rb-kpi"
          style={{ borderLeft: `4px solid ${gate.passed ? 'var(--rb-c1)' : 'var(--rb-c5)'}` }}
        >
          <div className="rb-kpi-label">验收判定</div>
          <div className="rb-kpi-value">{gate.passed ? '验收通过' : '验收未通过'}</div>
          <div className="rb-kpi-sub">{gate.reason}</div>
        </div>
        <div className="rb-kpis" style={{ marginTop: 10 }}>
          {(['pass', 'fail', 'skip', 'manual', 'infra_error'] as AccStatus[]).map((k) => (
            <Kpi key={k} label={ACC_STATUS_TEXT[k]} value={String(t[k])} />
          ))}
        </div>
        <p className="rb-desc" style={{ marginTop: 8 }}>
          状态语义：PASS 断言通过；FAIL 可复现的失败；SKIP 按规则不适用；MANUAL 供应商策略项需人工确认；
          INFRA 网络或服务端错误无法判断。
        </p>
      </div>

      <div className="rb-card">
        <h3 className="rb-h3">各套件结果</h3>
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>套件</th>
                <th>清单条目</th>
                <th>PASS</th>
                <th>FAIL</th>
                <th>SKIP</th>
                <th>MANUAL</th>
                <th>INFRA</th>
                <th>耗时</th>
              </tr>
            </thead>
            <tbody>
              {acceptance.suites.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td style={{ fontSize: 11 }}>{s.requirement}</td>
                  <td className="num">{s.counts.pass}</td>
                  <td className="num">{s.counts.fail}</td>
                  <td className="num">{s.counts.skip}</td>
                  <td className="num">{s.counts.manual}</td>
                  <td className="num">{s.counts.infra_error}</td>
                  <td className="num">{fmtDuration(s.durationMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rb-card">
        <h3 className="rb-h3">模型效果验收（Accuracy Results）</h3>
        <p className="rb-desc">
          要求供应商实测结果与官方结果 ±2%~±4% 浮动视为通过；本次判定容差 ±
          {acceptance.accuracyTolerancePct}%。
        </p>
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>数据集</th>
                <th>官方结果（%）</th>
                <th>供应商实测（%）</th>
                <th>差值</th>
                <th>判定</th>
              </tr>
            </thead>
            <tbody>
              {verdicts.map((v) => (
                <tr key={v.dataset}>
                  <td>{v.dataset}</td>
                  <td className="num">{v.official ?? '—'}</td>
                  <td className="num">{v.vendor ?? '—'}</td>
                  <td className="num">{v.diff == null ? '—' : `±${v.diff}%`}</td>
                  <td>
                    <span className={`rb-tag ${v.pass == null ? '' : v.pass ? 'pass' : 'fail'}`}>
                      {v.pass == null ? '待填' : v.pass ? '通过' : '超标'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showDetails &&
        acceptance.suites.map((s) => (
          <div className="rb-card" key={s.id}>
            <h3 className="rb-h3">{s.name} · 明细</h3>
            <p className="rb-desc">{s.desc}</p>
            <div className="rb-table-wrap">
              <table className="rb-table">
                <thead>
                  <tr>
                    <th>状态</th>
                    <th>用例</th>
                    <th>期望</th>
                    <th>实际</th>
                    <th>说明</th>
                  </tr>
                </thead>
                <tbody>
                  {s.checks.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <span className={`rb-tag ${accTagClass(c.status)}`}>
                          {ACC_STATUS_TEXT[c.status]}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'normal' }}>{c.name}</td>
                      <td style={{ whiteSpace: 'normal' }}>{c.expect ?? ''}</td>
                      <td style={{ whiteSpace: 'normal' }}>{c.got ?? ''}</td>
                      <td style={{ whiteSpace: 'normal' }}>{clip(c.detail, 400)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {s.notes.length > 0 && (
              <ul className="rb-notes">
                {s.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
    </section>
  );
}

export function ReportDoc({ report, showDetails = true }: { report: Report; showDetails?: boolean }) {
  const { endpoint, score } = report;
  // 只跑 KVV 预检时不展示误导性的 0 分评级
  const hasScored = report.perf.suites.length > 0 || report.func.results.length > 0;
  const pp = report.perf.params;
  return (
    <div className="rb">
      <div className="rb-head">
        <div>
          <div className="rb-title">大模型评测报告</div>
          <div className="rb-sub">
            {endpoint.model} · {endpoint.format === 'anthropic' ? 'Anthropic Messages' : 'OpenAI 兼容'} 接口
          </div>
        </div>
        <div className="rb-meta">
          <span>生成时间</span>
          <b>{fmtTime(report.createdAt)}</b>
          <span>测试耗时</span>
          <b>{fmtDuration(report.durationMs)}</b>
          <span>接口地址</span>
          <b>{endpoint.baseUrl}</b>
          <span>API Key</span>
          <b>{endpoint.maskedKey}</b>
        </div>
      </div>

      <section className="rb-section">
        <div className="rb-hero">
          <div className="rb-hero-main">
            {hasScored ? (
              <>
                <ScoreDonut value={score.total} label="综合得分" size={124} />
                <div>
                  <div className="rb-muted" style={{ fontSize: 12 }}>
                    综合评级
                  </div>
                  <div className="rb-grade">{score.grade}</div>
                  <div className="rb-muted" style={{ fontSize: 12 }}>
                    性能 45% + 功能 55%
                  </div>
                </div>
              </>
            ) : (
              <div>
                <div className="rb-muted" style={{ fontSize: 12 }}>
                  本次运行范围
                </div>
                <div className="rb-grade">仅 KVV 预检</div>
                <div className="rb-muted" style={{ fontSize: 12 }}>
                  未运行性能套件与功能用例，不产出综合评分
                </div>
              </div>
            )}
          </div>
          <div className="rb-hero-scores">
            {hasScored && (
              <>
                <div className="rb-pill">
                  <div className="rb-pill-label">性能得分</div>
                  <div className="rb-pill-value">{score.perfScore}</div>
                </div>
                <div className="rb-pill">
                  <div className="rb-pill-label">功能得分</div>
                  <div className="rb-pill-value">{score.funcScore}</div>
                </div>
              </>
            )}
            <div className="rb-pill">
              <div className="rb-pill-label">性能请求数</div>
              <div className="rb-pill-value">
                {report.perf.suites.reduce((a, s) => a + s.records.length, 0)}
              </div>
            </div>
            <div className="rb-pill">
              <div className="rb-pill-label">功能用例数</div>
              <div className="rb-pill-value">{report.func.results.length}</div>
            </div>
          </div>
        </div>
        {score.perfParts.length > 0 && (
          <div className="rb-card" style={{ marginTop: 12 }}>
            <h3 className="rb-h3">性能分项</h3>
            <HBars
              items={score.perfParts.map((p) => ({
                label: p.label,
                value: p.score,
                max: 100,
                suffix: ` 分 · ${p.value}`,
              }))}
            />
          </div>
        )}
      </section>

      <section className="rb-section">
        <h2 className="rb-h2">结论与建议</h2>
        <div className="rb-findings">
          {report.findings.map((f, i) => (
            <div className={`rb-finding ${f.level}`} key={i}>
              <div>
                <div className="rb-finding-title">{f.title}</div>
                <div className="rb-finding-detail">{f.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {report.kvv && report.kvv.suites.length > 0 && (
        <KvvSection kvv={report.kvv} showDetails={showDetails} />
      )}

      {report.acceptance && report.acceptance.suites.length > 0 && (
        <AcceptanceSection acceptance={report.acceptance} showDetails={showDetails} />
      )}

      {report.perf.suites.length > 0 && (
        <section className="rb-section">
          <h2 className="rb-h2">性能测试</h2>
          <p className="rb-desc">
            测试参数：温度 {endpoint.temperature} · 最大输出 {endpoint.maxTokens} tokens · 超时{' '}
            {endpoint.timeoutMs} ms · {endpoint.stream ? '流式' : '非流式'}请求
          </p>
          <p className="rb-desc">
            形态锁定（可复现）：并发级别 {pp.concurrencyLevels.join('/')}（每级 {pp.requestsPerLevel}{' '}
            请求） · QPS 定额 {pp.qpsTarget}/s（{pp.qpsArrival === 'poisson' ? '泊松突发' : '均匀'}到达，输入{' '}
            {fmtNum(pp.qpsInputTokens / 1000)}K/输出 {pp.qpsOutputTokens} tokens） · SLO TTFT≤
            {fmtMs(pp.sloTtftMs)} / ITL≤{fmtMs(pp.sloItlMs)} · 上下文阶梯 {pp.contextLengths.join('/')}
          </p>
          {report.perf.suites.map((s) => (
            <SuiteBlock suite={s} key={s.id} />
          ))}
        </section>
      )}

      {report.func.results.length > 0 && (
        <FuncSection results={report.func.results} showDetails={showDetails} />
      )}

      <div className="rb-foot">
        由 LLM Bench v{report.appVersion} 生成 · 评分标准 {report.standardVersion} · 报告 ID {report.id} · 测试环境 {report.userAgent}
      </div>
    </div>
  );
}
