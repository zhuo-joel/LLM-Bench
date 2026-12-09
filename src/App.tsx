import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  CheckSquare,
  ClipboardCheck,
  FileBarChart2,
  History,
  Languages,
  Menu,
  Rocket,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import { AcceptanceTab } from './components/AcceptanceTab';
import { ConfigPanel, type ConnState } from './components/ConfigPanel';
import { FuncTab } from './components/FuncTab';
import { HistoryTab } from './components/HistoryTab';
import { KvvTab } from './components/KvvTab';
import { LogPanel } from './components/LogPanel';
import { PerfTab } from './components/PerfTab';
import { ReportTab } from './components/ReportTab';
import { Button, cx } from './components/ui';
import { useT } from './i18n';
import { FUNC_CASES } from './engine/funcCases';
import { PERF_SUITES, totalEstimatedRequests } from './engine/perfSuites';
import { buildReport, runFuncCases, runPerfSuites } from './engine/runner';
import { KVV_SUITES, kvvGate, runKvvSuites } from './kvv/suites';
import type { KvvParams, KvvSuiteResult } from './kvv/suites';
import { ACC_SUITES, accGate, runAccSuites } from './acceptance/suites';
import type { AccParams, AccuracyRow, AccSuiteResult } from './acceptance/suites';
import { chat, listModels } from './lib/client';
import {
  clearHistory,
  deleteHistory,
  loadAccParams,
  loadAccuracyRows,
  loadAccuracyTolerance,
  loadConfig,
  loadFuncParams,
  loadHistory,
  loadKvvParams,
  loadPerfParams,
  loadStandard,
  resetStandard,
  saveAccParams,
  saveAccuracyRows,
  saveAccuracyTolerance,
  saveConfig,
  saveFuncParams,
  saveKvvParams,
  savePerfParams,
  saveReportToHistory,
  saveStandard,
} from './lib/storage';
import type { ScoreStandard } from './lib/standard';
import type {
  EndpointConfig,
  FuncParams,
  FuncResult,
  LogEntry,
  LogLevel,
  PerfParams,
  PerfSuiteResult,
  Report,
  RequestRecord,
} from './types';

type Tab = 'perf' | 'func' | 'kvv' | 'accept' | 'report' | 'history';
type Running = 'perf' | 'func' | 'kvv' | 'accept' | 'all' | null;

export default function App() {
  const { t, lang, setLang } = useT();
  const [cfg, setCfg] = useState<EndpointConfig>(() => loadConfig());
  const [persistKey, setPersistKey] = useState<boolean>(() => !!loadConfig().apiKey);
  const [perfParams, setPerfParams] = useState<PerfParams>(() => loadPerfParams());
  const [funcParams, setFuncParams] = useState<FuncParams>(() => loadFuncParams());
  const [kvvParams, setKvvParams] = useState<KvvParams>(() => loadKvvParams());
  const [accParams, setAccParams] = useState<AccParams>(() => loadAccParams());
  const [accuracyRows, setAccuracyRows] = useState<AccuracyRow[]>(() => loadAccuracyRows());
  const [accuracyTolerance, setAccuracyTolerance] = useState<number>(() => loadAccuracyTolerance());
  const [standard, setStandard] = useState<ScoreStandard>(() => loadStandard());
  const [selectedSuites, setSelectedSuites] = useState<string[]>(() => PERF_SUITES.map((s) => s.id));
  const [selectedCases, setSelectedCases] = useState<string[]>(() => FUNC_CASES.map((c) => c.id));
  const [selectedKvv, setSelectedKvv] = useState<string[]>(() => KVV_SUITES.map((s) => s.id));
  const [selectedAcc, setSelectedAcc] = useState<string[]>(() => ACC_SUITES.map((s) => s.id));
  const [kvvResults, setKvvResults] = useState<KvvSuiteResult[]>([]);
  const [accResults, setAccResults] = useState<AccSuiteResult[]>([]);
  const [tab, setTab] = useState<Tab>('perf');
  const [running, setRunning] = useState<Running>(null);
  const [progress, setProgress] = useState({ done: 0, total: 0, label: '' });
  const [records, setRecords] = useState<RequestRecord[]>([]);
  const [funcResults, setFuncResults] = useState<FuncResult[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [history, setHistory] = useState<Report[]>(() => loadHistory());
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [conn, setConn] = useState<ConnState>({ status: 'idle', message: '' });
  const [models, setModels] = useState<string[]>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const logId = useRef(0);

  const log = useCallback((msg: string, level: LogLevel = 'info') => {
    logId.current += 1;
    const entry: LogEntry = { id: logId.current, at: Date.now(), level, msg };
    setLogs((prev) => [...prev.slice(-299), entry]);
  }, []);

  useEffect(() => {
    saveConfig(cfg, persistKey);
  }, [cfg, persistKey]);
  useEffect(() => {
    savePerfParams(perfParams);
  }, [perfParams]);
  useEffect(() => {
    saveFuncParams(funcParams);
  }, [funcParams]);
  useEffect(() => {
    saveKvvParams(kvvParams);
  }, [kvvParams]);
  useEffect(() => {
    saveAccParams(accParams);
  }, [accParams]);
  useEffect(() => {
    saveAccuracyRows(accuracyRows);
  }, [accuracyRows]);
  useEffect(() => {
    saveAccuracyTolerance(accuracyTolerance);
  }, [accuracyTolerance]);
  useEffect(() => {
    saveStandard(standard);
  }, [standard]);

  /** 只校验接口地址（拉模型列表用，不需要模型 ID） */
  const validateUrl = useCallback((): string | null => {
    if (!cfg.baseUrl.trim()) return '请先填写接口地址';
    if (!/^https?:\/\//i.test(cfg.baseUrl.trim())) return '接口地址需要以 http:// 或 https:// 开头';
    return null;
  }, [cfg]);

  const validate = useCallback((): string | null => {
    const urlErr = validateUrl();
    if (urlErr) return urlErr;
    if (!cfg.model.trim()) return '请先填写模型 ID（可点右侧刷新按钮从接口拉取）';
    return null;
  }, [cfg, validateUrl]);

  const testConnection = useCallback(async () => {
    const err = validate();
    if (err) {
      setConn({ status: 'error', message: err });
      return;
    }
    setConn({ status: 'testing', message: '正在发送探测请求…' });
    const r = await chat(cfg, {
      messages: [{ role: 'user', content: '请只回复 OK' }],
      maxTokens: 16,
      temperature: 0,
      stream: false,
    });
    if (r.ok) {
      const reply = (r.content || r.reasoning || '').trim().slice(0, 40);
      setConn({ status: 'ok', message: `连接成功，模型回复：「${reply || '(空)'}」`, latencyMs: r.totalMs });
      log(`连接测试成功，耗时 ${Math.round(r.totalMs)} ms`, 'success');
    } else {
      setConn({ status: 'error', message: r.error || '连接失败' });
      log(`连接测试失败：${r.error}`, 'error');
    }
  }, [cfg, log, validate]);

  const fetchModels = useCallback(async () => {
    // 拉模型列表只需要接口地址有效，不要求先填模型 ID
    const err = validateUrl();
    if (err) {
      setConn({ status: 'error', message: err });
      return;
    }
    setFetchingModels(true);
    const r = await listModels(cfg);
    setFetchingModels(false);
    if (r.ok) {
      setModels(r.models);
      log(`已获取 ${r.models.length} 个模型`, r.models.length ? 'success' : 'warn');
      if (!r.models.length) {
        setConn({ status: 'error', message: '接口返回的模型列表为空' });
      } else if (!cfg.model.trim() || !r.models.includes(cfg.model)) {
        // 模型 ID 为空（或当前值不在列表中）时，自动填入首个可选模型
        setCfg((prev) => ({ ...prev, model: r.models[0] }));
        log(`已自动选择模型：${r.models[0]}`, 'info');
      }
    } else {
      log(`获取模型列表失败：${r.error}`, 'error');
      setConn({ status: 'error', message: `获取模型列表失败：${r.error}` });
    }
  }, [cfg, log, validateUrl]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    log('已请求停止测试，正在等待进行中的请求结束…', 'warn');
  }, [log]);

  const execute = useCallback(
    async (kind: Exclude<Running, null>) => {
      const err = validate();
      if (err) {
        log(err, 'error');
        setConn({ status: 'error', message: err });
        setShowConfig(true);
        return;
      }
      const ac = new AbortController();
      abortRef.current = ac;
      setRunning(kind);
      const startedAt = Date.now();
      let suites: PerfSuiteResult[] = [];
      let fResults: FuncResult[] = [];
      let kResults: KvvSuiteResult[] = [];
      let aResults: AccSuiteResult[] = [];

      try {
        if (kind !== 'func' && kind !== 'kvv' && kind !== 'accept') {
          const total = totalEstimatedRequests(perfParams, selectedSuites);
          let done = 0;
          setRecords([]);
          setProgress({ done: 0, total, label: '准备中' });
          log(`开始性能测试，共 ${selectedSuites.length} 个套件，预计 ${total} 个请求`);
          suites = await runPerfSuites(selectedSuites, {
            cfg,
            params: perfParams,
            signal: ac.signal,
            record: (r) => {
              done += 1;
              setRecords((prev) => [...prev, r]);
              setProgress({ done, total, label: `${r.label}` });
            },
            log,
            onSuite: (s, i, n) => log(`性能套件 ${i}/${n} 完成：${s.name}`, 'info'),
          });
        }

        if (kind !== 'perf' && kind !== 'kvv' && kind !== 'accept') {
          const cases = FUNC_CASES.filter((c) => selectedCases.includes(c.id));
          setFuncResults([]);
          setProgress({ done: 0, total: cases.length, label: '准备中' });
          log(`开始功能测试，共 ${cases.length} 项用例`);
          fResults = await runFuncCases(cases, {
            cfg,
            params: funcParams,
            signal: ac.signal,
            log,
            onResult: (r, done, total) => {
              setFuncResults((prev) => [...prev, r]);
              setProgress({ done, total, label: r.name });
            },
          });
        }

        // KVV 契约预检：单独运行，或作为完整评测的前置环节
        if (kind === 'kvv' || kind === 'all') {
          const defs = KVV_SUITES.filter((s) => selectedKvv.includes(s.id));
          const total = defs.reduce((a, s) => a + s.estimate(kvvParams), 0);
          let done = 0;
          setKvvResults([]);
          setProgress({ done: 0, total, label: '契约预检准备中' });
          log(`开始 KVV 契约预检，共 ${defs.length} 个套件，预计 ${total} 个请求`);
          const acc: KvvSuiteResult[] = [];
          kResults = await runKvvSuites(
            selectedKvv,
            {
              cfg,
              params: kvvParams,
              signal: ac.signal,
              log,
              onCheck: (_suiteId, c) => {
                done += 1;
                setProgress({ done, total, label: c.name });
              },
            },
            (s) => {
              acc.push(s);
              setKvvResults([...acc]);
            },
          );
        }

        // 供应商接入验收：单独运行，或作为完整评测的收尾环节
        if (kind === 'accept' || kind === 'all') {
          const defs = ACC_SUITES.filter((s) => selectedAcc.includes(s.id));
          const total = defs.reduce((a, s) => a + s.estimate(accParams), 0);
          let done = 0;
          setAccResults([]);
          setProgress({ done: 0, total, label: '接入验收准备中' });
          log(`开始供应商接入验收，共 ${defs.length} 个套件，预计 ${total} 个请求`);
          const acc: AccSuiteResult[] = [];
          aResults = await runAccSuites(
            selectedAcc,
            {
              cfg,
              params: accParams,
              signal: ac.signal,
              log,
              onCheck: (_suiteId, c) => {
                done += 1;
                setProgress({ done, total, label: c.name });
              },
            },
            (s) => {
              acc.push(s);
              setAccResults([...acc]);
            },
          );
        }

        const rep = buildReport({
          cfg,
          perfParams,
          funcParams,
          suites,
          funcResults: fResults,
          kvvParams,
          kvvSuites: kResults,
          accParams,
          accSuites: aResults,
          accuracyRows,
          accuracyTolerancePct: accuracyTolerance,
          standard,
          durationMs: Date.now() - startedAt,
        });
        setReport(rep);
        const saved = saveReportToHistory(rep);
        if (!saved.ok && saved.error) log(saved.error, 'warn');
        setHistory(loadHistory());
        setTab('report');
        const kvvNote = rep.kvv?.suites.length
          ? `，KVV 预检 ${kvvGate(rep.kvv.suites).passed ? '通过' : '未通过'}`
          : '';
        const accNote = rep.acceptance?.suites.length
          ? `，接入验收 ${accGate(rep.acceptance.suites).passed ? '通过' : '未通过'}`
          : '';
        log(
          `评测完成：综合 ${rep.score.total} 分（${rep.score.grade}），性能 ${rep.score.perfScore}，功能 ${rep.score.funcScore}${kvvNote}${accNote}（标准 ${rep.standardVersion}）`,
          'success',
        );
      } catch (e) {
        log(`执行出错：${(e as Error).message}`, 'error');
      } finally {
        setRunning(null);
        abortRef.current = null;
      }
    },
    [
      accParams,
      accuracyRows,
      accuracyTolerance,
      cfg,
      funcParams,
      kvvParams,
      log,
      perfParams,
      selectedAcc,
      selectedCases,
      selectedKvv,
      selectedSuites,
      standard,
      validate,
    ],
  );

  const tabs: { id: Tab; label: string; icon: typeof Activity }[] = [
    { id: 'perf', label: t('nav.perf'), icon: Activity },
    { id: 'func', label: t('nav.func'), icon: CheckSquare },
    { id: 'kvv', label: t('nav.kvv'), icon: ShieldCheck },
    { id: 'accept', label: t('nav.accept'), icon: ClipboardCheck },
    { id: 'report', label: t('nav.report'), icon: FileBarChart2 },
    { id: 'history', label: t('nav.history'), icon: History },
  ];

  return (
    <div className="flex h-screen overflow-hidden">
      {showConfig && (
        <div
          className="no-print fixed inset-0 z-20 bg-slate-900/30 lg:hidden"
          onClick={() => setShowConfig(false)}
        />
      )}

      <aside
        className={cx(
          'no-print fixed inset-y-0 left-0 z-30 w-80 shrink-0 border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0',
          showConfig ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <button
          type="button"
          onClick={() => setShowConfig(false)}
          className="absolute top-3 right-3 rounded p-1 text-slate-400 hover:bg-slate-100 lg:hidden cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
        <ConfigPanel
          cfg={cfg}
          onChange={setCfg}
          persistKey={persistKey}
          onPersistKey={setPersistKey}
          conn={conn}
          onTest={testConnection}
          models={models}
          onFetchModels={fetchModels}
          fetchingModels={fetchingModels}
          disabled={running !== null}
          standard={standard}
          onStandard={setStandard}
          onResetStandard={resetStandard}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
          <button
            type="button"
            onClick={() => setShowConfig(true)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Activity className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold text-slate-800">LLM Bench</div>
              <div className="text-[11px] text-slate-400">{t('app.subtitle')}</div>
            </div>
          </div>

          <nav className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cx(
                    'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer',
                    active ? 'bg-white text-indigo-600 shadow-2xs' : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                  {t.id === 'report' && report && (
                    <span className="ml-0.5 rounded bg-indigo-50 px-1 text-[10px] text-indigo-600">
                      {report.score.grade}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden max-w-56 truncate text-xs text-slate-400 xl:block" title={`${cfg.baseUrl} · ${cfg.model}`}>
              {cfg.model || t('app.noModel')}
            </span>
            <button
              type="button"
              onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
              title={t('app.langSwitch')}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Languages className="h-3.5 w-3.5" />
              {lang === 'zh' ? 'EN' : '中文'}
            </button>
            {running ? (
              <Button variant="danger" size="sm" onClick={stop}>
                <Square className="h-3.5 w-3.5" /> {t('action.stop')}
              </Button>
            ) : (
              <Button size="sm" onClick={() => execute('all')}>
                <Rocket className="h-3.5 w-3.5" /> {t('action.runAll')}
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-5">
          <div className="mx-auto max-w-6xl">
            {tab === 'perf' && (
              <PerfTab
                params={perfParams}
                onParams={setPerfParams}
                selected={selectedSuites}
                onSelected={setSelectedSuites}
                running={running !== null && running !== 'func' && running !== 'kvv'}
                progress={progress}
                records={records}
                onRun={() => execute('perf')}
                onStop={stop}
              />
            )}
            {tab === 'func' && (
              <FuncTab
                params={funcParams}
                onParams={setFuncParams}
                selected={selectedCases}
                onSelected={setSelectedCases}
                running={running !== null && running !== 'perf' && running !== 'kvv'}
                progress={progress}
                results={funcResults}
                onRun={() => execute('func')}
                onStop={stop}
              />
            )}
            {tab === 'kvv' && (
              <KvvTab
                params={kvvParams}
                onParams={setKvvParams}
                selected={selectedKvv}
                onSelected={setSelectedKvv}
                running={running !== null && running !== 'perf' && running !== 'func' && running !== 'accept'}
                progress={progress}
                suites={kvvResults}
                onRun={() => execute('kvv')}
                onStop={stop}
              />
            )}
            {tab === 'accept' && (
              <AcceptanceTab
                params={accParams}
                onParams={setAccParams}
                selected={selectedAcc}
                onSelected={setSelectedAcc}
                running={running !== null && running !== 'perf' && running !== 'func' && running !== 'kvv'}
                progress={progress}
                suites={accResults}
                accuracyRows={accuracyRows}
                onAccuracyRows={setAccuracyRows}
                tolerancePct={accuracyTolerance}
                onTolerancePct={setAccuracyTolerance}
                onRun={() => execute('accept')}
                onStop={stop}
              />
            )}
            {tab === 'report' && (
              <ReportTab report={report} onRunAll={() => execute('all')} running={running !== null} />
            )}
            {tab === 'history' && (
              <HistoryTab
                history={history}
                currentId={report?.id}
                onView={(r) => {
                  setReport(r);
                  setTab('report');
                }}
                onDelete={(id) => setHistory(deleteHistory(id))}
                onClear={() => setHistory(clearHistory())}
              />
            )}
          </div>
        </main>

        <LogPanel logs={logs} onClear={() => setLogs([])} />
      </div>
    </div>
  );
}
