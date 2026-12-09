// 评测报告文档：页面内展示与导出 HTML 共用同一组件

import { errorBreakdown, fmtDuration, fmtMs, fmtNum, fmtPct, fmtTime } from '../lib/stats';
import type { FuncResult, PerfSuiteResult, Report } from '../types';
import { kvvGate } from '../kvv/suites';
import type { KvvStatus } from '../kvv/suites';
import { accGate, accuracyVerdict } from '../acceptance/suites';
import type { AccStatus } from '../acceptance/suites';
import { KVV_OFFICIAL_BASELINES, KVV_REPO_URL } from '../kvv/data';
import { BarGroup, Histogram, HBars, LineChart, ScoreDonut } from './Charts';
import { useT } from '../i18n';
import { t as gt } from '../i18n';

function clip(text: string, n: number): string {
  if (!text) return '';
  return text.length > n ? `${text.slice(0, n)}\n…${gt('rd.clip')}` : text;
}

function statusOf(r: FuncResult): { cls: string; text: string } {
  if (!r.ok) return { cls: 'fail', text: gt('rd.verdict.reqFail') };
  if (r.score >= 0.999) return { cls: 'pass', text: gt('rd.verdict.pass') };
  if (r.score >= 0.8) return { cls: 'pass', text: gt('rd.verdict.basic') };
  if (r.score > 0) return { cls: 'partial', text: gt('rd.verdict.partial') };
  return { cls: 'fail', text: gt('rd.verdict.fail') };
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
  const { t } = useT();
  const okRecords = suite.records.filter((r) => r.ok);
  const ttftValues = okRecords.map((r) => r.ttftMs).filter((v): v is number => v != null);
  const errs = errorBreakdown(suite.records);
  const latencySeries = (suite.series ?? []).filter((s) => s.unit === 'ms');
  const otherSeries = (suite.series ?? []).filter((s) => s.unit !== 'ms');

  return (
    <div className="rb-card">
      <h3 className="rb-h3">{t(`suite.${suite.id}.name`)}</h3>
      <p className="rb-desc">{t(`suite.${suite.id}.desc`)}</p>

      <div className="rb-kpis">
        <Kpi
          label={t('rd.kpi.count')}
          value={`${suite.total.ok}/${suite.total.count}`}
          sub={fmtPct(suite.total.successRate, 0)}
        />
        <Kpi label={t('rd.kpi.ttftP50')} value={fmtMs(suite.ttft.p50)} sub={t('rd.kpi.mean', { v: fmtMs(suite.ttft.mean) })} />
        <Kpi label={t('rd.kpi.ttftP95')} value={fmtMs(suite.ttft.p95)} sub={t('rd.kpi.p99', { v: fmtMs(suite.ttft.p99) })} />
        <Kpi label={t('rd.kpi.totalP50')} value={fmtMs(suite.total.p50)} sub={t('rd.kpi.mean', { v: fmtMs(suite.total.mean) })} />
        <Kpi label={t('rd.kpi.totalP95')} value={fmtMs(suite.total.p95)} sub={t('rd.kpi.max', { v: fmtMs(suite.total.max) })} />
        <Kpi
          label={t('rd.kpi.decodeTps')}
          value={suite.tps.ok ? `${fmtNum(suite.tps.mean)} tok/s` : '—'}
          sub={suite.tps.ok ? `P50 ${fmtNum(suite.tps.p50)}` : undefined}
        />
        <Kpi
          label={t('rd.kpi.itlP50')}
          value={suite.itl.ok ? fmtMs(suite.itl.p50) : '—'}
          sub={suite.itl.ok ? `P95 ${fmtMs(suite.itl.p95)}` : t('rd.kpi.itlNoStream')}
        />
        {suite.slo && (
          <Kpi
            label={t('rd.kpi.slo')}
            value={fmtPct(suite.slo.rate, 0)}
            sub={t('rd.kpi.sloSub', { ttft: fmtMs(suite.slo.ttftMs), itl: fmtMs(suite.slo.itlMs) })}
          />
        )}
        <Kpi label={t('rd.kpi.duration')} value={fmtDuration(suite.durationMs)} />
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
            title={t('rd.chart.perReq')}
            unit="ms"
            labels={latencySeries[0].points.map((p) => p.x)}
            series={latencySeries.map((s) => ({ name: s.name, values: s.points.map((p) => p.y) }))}
          />
        ) : (
          <BarGroup
            title={t('rd.chart.perConc')}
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
        <Histogram title={t('rd.chart.ttftHist')} unit="ms" values={ttftValues} />
      )}

      {errs.length > 0 && (
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>{t('rd.err.type')}</th>
                <th>{t('rd.err.count')}</th>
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
  const { t } = useT();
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
      <h2 className="rb-h2">{t('rd.func.title')}</h2>
      <div className="rb-card">
        <h3 className="rb-h3">{t('rd.func.dimensions')}</h3>
        <HBars items={catItems} />
      </div>

      <div className="rb-card">
        <h3 className="rb-h3">{t('rd.func.summary')}</h3>
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>{t('rd.func.colCase')}</th>
                <th>{t('rd.func.colDim')}</th>
                <th>{t('rd.func.colWeight')}</th>
                <th>{t('rd.func.colScore')}</th>
                <th>{t('rd.func.colDuration')}</th>
                <th>{t('rd.func.colResult')}</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => {
                const st = statusOf(r);
                return (
                  <tr key={r.caseId}>
                    <td>{r.name}</td>
                    <td>{t(`funcCat.${r.category}`)}</td>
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
            {t('rd.func.details')}
          </h3>
          {results.map((r) => {
            const st = statusOf(r);
            return (
              <div className="rb-case" key={r.caseId}>
                <div className="rb-case-head">
                  <span className="rb-case-name">{r.name}</span>
                  <span className="rb-tag">{t(`funcCat.${r.category}`)}</span>
                  <span className={`rb-tag ${st.cls}`}>{st.text}</span>
                  <span className="rb-muted">
                    {t('rd.func.meta', { w: r.weight, s: Math.round(r.score * 100), d: fmtMs(r.totalMs) })}
                    {r.ttftMs != null ? ` · TTFT ${fmtMs(r.ttftMs)}` : ''}
                  </span>
                </div>
                <p className="rb-desc" style={{ marginTop: 6 }}>
                  {r.desc}
                </p>
                <div className="rb-label">{t('rd.func.prompt')}</div>
                <pre className="rb-pre">{clip(r.prompt, 1500)}</pre>
                {r.outputs.map((o, i) => (
                  <div key={i}>
                    <div className="rb-label">
                      {r.outputs.length > 1 ? t('rd.func.outputTurn', { n: i + 1 }) : t('rd.func.output')}
                    </div>
                    <pre className="rb-pre">{clip(o || t('rd.func.empty'), 3000)}</pre>
                  </div>
                ))}
                {r.toolCalls.length > 0 && (
                  <>
                    <div className="rb-label">{t('rd.func.toolCalls')}</div>
                    <pre className="rb-pre">{JSON.stringify(r.toolCalls, null, 2)}</pre>
                  </>
                )}
                {r.error && (
                  <div className="rb-label" style={{ color: 'var(--rb-c5)' }}>
                    {t('rd.func.error')}{r.error}
                  </div>
                )}
                {r.checks.length > 0 && (
                  <ul className="rb-checks">
                    {r.checks.map((c, i) => (
                      <li key={i}>
                        <span className={c.ok ? 'rb-check-ok' : 'rb-check-no'}>{c.ok ? '✓' : '✕'}</span>
                        <span>{c.label}</span>
                        {c.got !== undefined && c.got !== '' && (
                          <span className="rb-check-got">{t('rd.func.got')}{clip(c.got, 160)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {r.judgeNote && <div className="rb-label">{t('rd.func.judge')}{r.judgeNote}</div>}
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
  const { t } = useT();
  const gate = kvvGate(kvv.suites);
  const tt = gate.totals;
  const statusText: Record<KvvStatus, string> = {
    pass: 'PASS',
    fail: 'FAIL',
    skip: 'SKIP',
    blocked: 'BLOCKED',
    infra_error: 'INFRA',
  };

  return (
    <section className="rb-section">
      <h2 className="rb-h2">{t('rd.kvv.title')}</h2>
      <p className="rb-desc">
        {t('rd.kvv.intro')}{' '}
        <b>{kvv.params.thinkMode}</b> · {t('rd.kvv.tokenParam')} <b>{kvv.params.tokenParam}</b> ·{' '}
        {kvv.params.enableThinkingEffort ? t('rd.kvv.effortOn') : t('rd.kvv.effortOff')}。{t('rd.kvv.note')}
      </p>

      <div className="rb-card">
        <div
          className="rb-kpi"
          style={{
            borderLeft: `4px solid ${gate.passed ? 'var(--rb-c1)' : 'var(--rb-c5)'}`,
          }}
        >
          <div className="rb-kpi-label">{t('rd.kvv.gate')}</div>
          <div className="rb-kpi-value">
            {gate.passed ? t('rd.kvv.gatePass') : t('rd.kvv.gateFail')}
          </div>
          <div className="rb-kpi-sub">{gate.reason}</div>
        </div>
        <div className="rb-kpis" style={{ marginTop: 10 }}>
          {(['pass', 'fail', 'skip', 'blocked', 'infra_error'] as KvvStatus[]).map((k) => (
            <Kpi key={k} label={statusText[k]} value={String(tt[k])} />
          ))}
        </div>
        <p className="rb-desc" style={{ marginTop: 8 }}>
          {t('rd.kvv.statusSemantics')}
        </p>
      </div>

      <div className="rb-card">
        <h3 className="rb-h3">{t('rd.kvv.suiteResults')}</h3>
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>{t('rd.kvv.colSuite')}</th>
                <th>{t('rd.kvv.colPath')}</th>
                <th>PASS</th>
                <th>FAIL</th>
                <th>SKIP</th>
                <th>BLOCKED</th>
                <th>INFRA</th>
                <th>{t('rd.kvv.colDuration')}</th>
              </tr>
            </thead>
            <tbody>
              {kvv.suites.map((s) => (
                <tr key={s.id}>
                  <td>{t(`kvvSuite.${s.id}.name`)}</td>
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
            <h3 className="rb-h3">{t(`kvvSuite.${s.id}.name`)} · {t('rd.kvv.details')}</h3>
            <p className="rb-desc">{t(`kvvSuite.${s.id}.desc`)}</p>
            <div className="rb-table-wrap">
              <table className="rb-table">
                <thead>
                  <tr>
                    <th>{t('rd.kvv.colStatus')}</th>
                    <th>{t('rd.kvv.colCase')}</th>
                    <th>{t('rd.kvv.colExpect')}</th>
                    <th>{t('rd.kvv.colActual')}</th>
                    <th>{t('rd.kvv.colNote')}</th>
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
        <h3 className="rb-h3">{t('rd.kvv.baselineTitle')}</h3>
        <p className="rb-desc">
          {t('rd.kvv.baselineNote')}
        </p>
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>{t('rd.kvv.colVendor')}</th>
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
          {t('rd.kvv.dataSource', { url: KVV_REPO_URL })}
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
  const { t } = useT();
  const gate = accGate(acceptance.suites);
  const tt = gate.totals;
  const verdicts = accuracyVerdict(acceptance.accuracy, acceptance.accuracyTolerancePct);

  return (
    <section className="rb-section">
      <h2 className="rb-h2">{t('rd.acc.title')}</h2>
      <p className="rb-desc">
        {t('rd.acc.intro')}
      </p>

      <div className="rb-card">
        <div
          className="rb-kpi"
          style={{ borderLeft: `4px solid ${gate.passed ? 'var(--rb-c1)' : 'var(--rb-c5)'}` }}
        >
          <div className="rb-kpi-label">{t('rd.acc.gate')}</div>
          <div className="rb-kpi-value">{gate.passed ? t('rd.acc.gatePass') : t('rd.acc.gateFail')}</div>
          <div className="rb-kpi-sub">{gate.reason}</div>
        </div>
        <div className="rb-kpis" style={{ marginTop: 10 }}>
          {(['pass', 'fail', 'skip', 'manual', 'infra_error'] as AccStatus[]).map((k) => (
            <Kpi key={k} label={ACC_STATUS_TEXT[k]} value={String(tt[k])} />
          ))}
        </div>
        <p className="rb-desc" style={{ marginTop: 8 }}>
          {t('rd.acc.statusSemantics')}
        </p>
      </div>

      <div className="rb-card">
        <h3 className="rb-h3">{t('rd.acc.suiteResults')}</h3>
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>{t('rd.acc.colSuite')}</th>
                <th>{t('rd.acc.colReq')}</th>
                <th>PASS</th>
                <th>FAIL</th>
                <th>SKIP</th>
                <th>MANUAL</th>
                <th>INFRA</th>
                <th>{t('rd.acc.colDuration')}</th>
              </tr>
            </thead>
            <tbody>
              {acceptance.suites.map((s) => (
                <tr key={s.id}>
                  <td>{t(`accSuite.${s.id}.name`)}</td>
                  <td style={{ fontSize: 11 }}>{t(`accSuite.${s.id}.req`)}</td>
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
        <h3 className="rb-h3">{t('rd.acc.accuracyTitle')}</h3>
        <p className="rb-desc">
          {t('rd.acc.accuracyNote')}
          {acceptance.accuracyTolerancePct}%。
        </p>
        <div className="rb-table-wrap">
          <table className="rb-table">
            <thead>
              <tr>
                <th>{t('rd.acc.colDataset')}</th>
                <th>{t('rd.acc.colOfficial')}</th>
                <th>{t('rd.acc.colVendor')}</th>
                <th>{t('rd.acc.colDiff')}</th>
                <th>{t('rd.acc.colVerdict')}</th>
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
                      {v.pass == null ? t('rd.acc.verdictPending') : v.pass ? t('rd.acc.verdictPass') : t('rd.acc.verdictFail')}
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
            <h3 className="rb-h3">{t(`accSuite.${s.id}.name`)} · {t('rd.kvv.details')}</h3>
            <p className="rb-desc">{t(`accSuite.${s.id}.desc`)}</p>
            <div className="rb-table-wrap">
              <table className="rb-table">
                <thead>
                  <tr>
                    <th>{t('rd.acc.colStatus')}</th>
                    <th>{t('rd.acc.colCase')}</th>
                    <th>{t('rd.acc.colExpect')}</th>
                    <th>{t('rd.acc.colActual')}</th>
                    <th>{t('rd.acc.colNote')}</th>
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
  const { t } = useT();
  const { endpoint, score } = report;
  // 只跑 KVV 预检时不展示误导性的 0 分评级
  const hasScored = report.perf.suites.length > 0 || report.func.results.length > 0;
  const pp = report.perf.params;
  return (
    <div className="rb">
      <div className="rb-head">
        <div>
          <div className="rb-title">{t('rd.title')}</div>
          <div className="rb-sub">
            {endpoint.model} · {endpoint.format === 'anthropic' ? 'Anthropic Messages' : t('rd.subOpenai')} {t('rd.subApi')}
          </div>
        </div>
        <div className="rb-meta">
          <span>{t('rd.genTime')}</span>
          <b>{fmtTime(report.createdAt)}</b>
          <span>{t('rd.duration')}</span>
          <b>{fmtDuration(report.durationMs)}</b>
          <span>{t('rd.baseUrl')}</span>
          <b>{endpoint.baseUrl}</b>
          <span>{t('rd.apiKey')}</span>
          <b>{endpoint.maskedKey}</b>
        </div>
      </div>

      <section className="rb-section">
        <div className="rb-hero">
          <div className="rb-hero-main">
            {hasScored ? (
              <>
                <ScoreDonut value={score.total} label={t('rd.hero.totalScore')} size={124} />
                <div>
                  <div className="rb-muted" style={{ fontSize: 12 }}>
                    {t('rd.hero.grade')}
                  </div>
                  <div className="rb-grade">{score.grade}</div>
                  <div className="rb-muted" style={{ fontSize: 12 }}>
                    {t('rd.hero.blend')}
                  </div>
                </div>
              </>
            ) : (
              <div>
                <div className="rb-muted" style={{ fontSize: 12 }}>
                  {t('rd.hero.scopeOnly')}
                </div>
                <div className="rb-grade">{t('rd.hero.kvvOnly')}</div>
                <div className="rb-muted" style={{ fontSize: 12 }}>
                  {t('rd.hero.kvvOnlyDesc')}
                </div>
              </div>
            )}
          </div>
          <div className="rb-hero-scores">
            {hasScored && (
              <>
                <div className="rb-pill">
                  <div className="rb-pill-label">{t('rd.hero.perfScore')}</div>
                  <div className="rb-pill-value">{score.perfScore}</div>
                </div>
                <div className="rb-pill">
                  <div className="rb-pill-label">{t('rd.hero.funcScore')}</div>
                  <div className="rb-pill-value">{score.funcScore}</div>
                </div>
              </>
            )}
            <div className="rb-pill">
              <div className="rb-pill-label">{t('rd.hero.perfReqs')}</div>
              <div className="rb-pill-value">
                {report.perf.suites.reduce((a, s) => a + s.records.length, 0)}
              </div>
            </div>
            <div className="rb-pill">
              <div className="rb-pill-label">{t('rd.hero.funcCases')}</div>
              <div className="rb-pill-value">{report.func.results.length}</div>
            </div>
          </div>
        </div>
        {score.perfParts.length > 0 && (
          <div className="rb-card" style={{ marginTop: 12 }}>
            <h3 className="rb-h3">{t('rd.perfParts')}</h3>
            <HBars
              items={score.perfParts.map((p) => ({
                label: p.label,
                value: p.score,
                max: 100,
                suffix: t('rd.pts', { v: p.value }),
              }))}
            />
          </div>
        )}
      </section>

      <section className="rb-section">
        <h2 className="rb-h2">{t('rd.findings')}</h2>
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
          <h2 className="rb-h2">{t('rd.perfTitle')}</h2>
          <p className="rb-desc">
            {t('rd.perfParams', {
              temp: endpoint.temperature,
              max: endpoint.maxTokens,
              timeout: endpoint.timeoutMs,
              stream: endpoint.stream ? t('rd.perfStream') : t('rd.perfNonStream'),
            })}
          </p>
          <p className="rb-desc">
            {t('rd.shapeLock', {
              levels: pp.concurrencyLevels.join('/'),
              perLevel: pp.requestsPerLevel,
              qps: pp.qpsTarget,
              arrival: pp.qpsArrival === 'poisson' ? t('rd.arrivalPoisson') : t('rd.arrivalUniform'),
              input: fmtNum(pp.qpsInputTokens / 1000),
              output: pp.qpsOutputTokens,
              sloTtft: fmtMs(pp.sloTtftMs),
              sloItl: fmtMs(pp.sloItlMs),
              ctx: pp.contextLengths.join('/'),
            })}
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
        {t('rd.foot', { v: report.appVersion, sv: report.standardVersion, id: report.id, ua: report.userAgent })}
      </div>
    </div>
  );
}
