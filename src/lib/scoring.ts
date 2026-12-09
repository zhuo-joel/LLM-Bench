// 评分与结论生成
// 评分阈值、权重与评级线全部来自 lib/standard.ts（统一评分标准），此处只做计算。

import { errorBreakdown, fmtMs, fmtNum, fmtPct, fmtRate } from './stats';
import { t } from '../i18n';
import type { Finding, FuncResult, PerfSuiteResult, ScoreBreakdown } from '../types';
import { kvvGate } from '../kvv/suites';
import type { KvvSuiteResult } from '../kvv/suites';
import { accGate } from '../acceptance/suites';
import type { AccSuiteResult } from '../acceptance/suites';
import { DEFAULT_STANDARD } from './standard';
import type { HigherRule, LowerRule, ScoreStandard } from './standard';

/** 越低越好（如延迟） */
function scoreLower(v: number, rule: LowerRule): number {
  for (const [limit, s] of rule.table) if (v <= limit) return s;
  return rule.fallback;
}

/** 越高越好（如吞吐、成功率） */
function scoreHigher(v: number, rule: HigherRule): number {
  for (const [limit, s] of rule.table) if (v >= limit) return s;
  return rule.fallback;
}

export function gradeOf(total: number, standard: ScoreStandard = DEFAULT_STANDARD): ScoreBreakdown['grade'] {
  if (total >= standard.gradeLines.S) return 'S';
  if (total >= standard.gradeLines.A) return 'A';
  if (total >= standard.gradeLines.B) return 'B';
  if (total >= standard.gradeLines.C) return 'C';
  return 'D';
}

export function funcScoreOf(results: FuncResult[]): number {
  if (!results.length) return 0;
  const totalWeight = results.reduce((a, r) => a + r.weight, 0);
  const got = results.reduce((a, r) => a + r.score * r.weight, 0);
  return totalWeight ? (got / totalWeight) * 100 : 0;
}

export function computeScore(
  suites: PerfSuiteResult[],
  funcResults: FuncResult[],
  standard: ScoreStandard = DEFAULT_STANDARD,
): ScoreBreakdown {
  const parts: ScoreBreakdown['perfParts'] = [];
  const base = suites.find((s) => s.id === 'baseline');
  const conc = suites.find((s) => s.id === 'concurrency');
  const long = suites.find((s) => s.id === 'long-output');
  const ctx = suites.find((s) => s.id === 'long-context');
  const stab = suites.find((s) => s.id === 'stability');

  if (base && base.ttft.ok > 0) {
    const v = base.ttft.p50;
    parts.push({
      label: t('score.part.ttft'),
      weight: standard.ttft.weight,
      score: scoreLower(v, standard.ttft.rule),
      value: `P50 ${fmtMs(v)}`,
    });
  }

  const tpsSource = long && long.tps.ok > 0 ? long : base;
  if (tpsSource && tpsSource.tps.ok > 0) {
    const v = tpsSource.tps.mean;
    parts.push({
      label: t('score.part.tps'),
      weight: standard.tps.weight,
      score: scoreHigher(v, standard.tps.rule),
      value: `${fmtNum(v)} tok/s`,
    });
  }

  if (conc && conc.total.count > 0) {
    const sr = conc.total.successRate;
    const p95 = conc.total.p95;
    const s1 = scoreHigher(sr, standard.concurrency.success);
    const s2 = scoreLower(p95, standard.concurrency.p95);
    parts.push({
      label: t('score.part.concurrency'),
      weight: standard.concurrency.weight,
      score: Math.round(s1 * standard.concurrency.mix[0] + s2 * standard.concurrency.mix[1]),
      value: t('score.val.srP95', { sr: fmtPct(sr, 0), p95: fmtMs(p95) }),
    });
  }

  const cap = suites.find((s) => s.id === 'capacity');
  if (cap?.capacity && cap.capacity.profiles.length) {
    const c = cap.capacity;
    const tested = Math.max(1, c.maxLevelTested);
    // 各画像「最大可用并发 / 最高测试并发」的均值
    const reach =
      c.profiles.reduce((a, pr) => a + Math.min(1, pr.maxOkConcurrency / tested), 0) / c.profiles.length;
    const s1 = Math.round(reach * 100);
    const s2 = scoreHigher(c.peakTpm, standard.capacity.tpm);
    parts.push({
      label: t('score.part.capacity'),
      weight: standard.capacity.weight,
      score: Math.round(s1 * standard.capacity.mix[0] + s2 * standard.capacity.mix[1]),
      value: t('score.val.capacity', { min: c.minOkConcurrency || t('score.val.notOk'), peak: fmtRate(c.peakTpm) }),
    });
  }

  if (stab && stab.total.count > 0) {
    const sr = stab.total.successRate;
    parts.push({
      label: t('score.part.stability'),
      weight: standard.stability.weight,
      score: scoreHigher(sr, standard.stability.rule),
      value: t('score.val.sr', { v: fmtPct(sr, 0) }),
    });
  }

  if (ctx && ctx.total.count > 0) {
    const sr = ctx.total.successRate;
    parts.push({
      label: t('score.part.longContext'),
      weight: standard.longContext.weight,
      score: scoreHigher(sr, standard.longContext.rule),
      value: t('score.val.sr', { v: fmtPct(sr, 0) }),
    });
  }

  const probeSuite = suites.find((s) => s.id === 'context-probe');
  if (probeSuite?.probe && probeSuite.probe.maxOkTokens > 0) {
    const v = probeSuite.probe.maxOkTokens;
    parts.push({
      label: t('score.part.ctxWindow'),
      weight: standard.contextProbe.weight,
      score: scoreHigher(v, standard.contextProbe.rule),
      value: t('score.val.ctxWindow', { v: fmtRate(v) }),
    });
  }

  const lt = suites.find((s) => s.id === 'long-task');
  if (lt?.longTask && (lt.longTask.inputMaxTokens > 0 || lt.longTask.outputTokens > 0)) {
    const ltSum = lt.longTask;
    const s1 = ltSum.inputAllOk ? 100 : 60;
    const s2 = scoreLower(ltSum.outputDecayPct, standard.longTask.decay);
    const s3 = ltSum.outputTps > 0 ? scoreHigher(ltSum.outputTps, standard.longTask.tps) : standard.longTask.tpsFallback;
    parts.push({
      label: t('score.part.longTask'),
      weight: standard.longTask.weight,
      score: Math.round(
        s1 * standard.longTask.mix[0] + s2 * standard.longTask.mix[1] + s3 * standard.longTask.mix[2],
      ),
      value: t('score.val.longTask', { prefill: fmtNum(ltSum.inputPrefillTps), output: fmtNum(ltSum.outputTps) }),
    });
  }

  const wSum = parts.reduce((a, p) => a + p.weight, 0);
  const perfScore = wSum ? parts.reduce((a, p) => a + p.score * p.weight, 0) / wSum : 0;
  const funcScore = funcResults.length ? funcScoreOf(funcResults) : 0;

  let total: number;
  if (parts.length && funcResults.length) {
    total = perfScore * standard.blend.perf + funcScore * standard.blend.func;
  } else if (parts.length) total = perfScore;
  else total = funcScore;

  total = Math.round(total * 10) / 10;
  return {
    perfScore: Math.round(perfScore * 10) / 10,
    funcScore: Math.round(funcScore * 10) / 10,
    total,
    grade: gradeOf(total, standard),
    perfParts: parts,
  };
}

export function buildFindings(
  suites: PerfSuiteResult[],
  funcResults: FuncResult[],
  score: ScoreBreakdown,
  kvvSuites: KvvSuiteResult[] = [],
  accSuites: AccSuiteResult[] = [],
): Finding[] {
  const out: Finding[] = [];
  const allRecords = suites.flatMap((s) => s.records);
  const base = suites.find((s) => s.id === 'baseline');
  const conc = suites.find((s) => s.id === 'concurrency');
  const ctx = suites.find((s) => s.id === 'long-context');
  const stab = suites.find((s) => s.id === 'stability');
  const long = suites.find((s) => s.id === 'long-output');

  // 只跑了 KVV 预检时，仍要给出准入结论，因此不能在此提前返回
  if (!suites.length && !funcResults.length && !kvvSuites.length) {
    out.push({ level: 'info', title: '尚未执行测试', detail: '请至少运行一项性能套件或功能测试。' });
    return out;
  }

  // 总体（无性能/功能数据时只说明 KVV 预检，不给出误导性的综合评级）
  if (suites.length || funcResults.length) {
    out.push({
      level: score.total >= 80 ? 'good' : score.total >= 60 ? 'info' : 'warn',
      title: `综合评级 ${score.grade}（${score.total} 分）`,
      detail: `性能得分 ${score.perfScore}，功能得分 ${score.funcScore}。${
        score.total >= 80
          ? '整体表现良好，可满足常规生产使用。'
          : score.total >= 60
            ? '存在明显短板，建议结合下方明细定位瓶颈后再投入使用。'
            : '表现较差，不建议直接用于生产场景。'
      }`,
    });
  }

  // TTFT
  if (base && base.ttft.ok > 0) {
    const v = base.ttft.p50;
    out.push({
      level: v <= 500 ? 'good' : v <= 1500 ? 'info' : v <= 3000 ? 'warn' : 'bad',
      title: `首 token 延迟 P50 ${fmtMs(v)}`,
      detail:
        v <= 500
          ? '首 token 响应迅速，交互体验好。'
          : v <= 1500
            ? '首 token 延迟处于中等水平，对话场景可接受。'
            : '首 token 延迟偏高，瓶颈通常在预填充（prefill）阶段或服务端排队，建议降低并发或缩短提示词。',
    });
    if (base.ttft.stddev > base.ttft.mean * 0.6 && base.ttft.ok > 2) {
      out.push({
        level: 'warn',
        title: '首 token 延迟波动较大',
        detail: `标准差 ${fmtMs(base.ttft.stddev)}，均值 ${fmtMs(base.ttft.mean)}，请求之间差异明显，可能存在排队或后端负载不均。`,
      });
    }
  }

  // 吞吐
  const tpsSrc = long && long.tps.ok > 0 ? long : base;
  if (tpsSrc && tpsSrc.tps.ok > 0) {
    const v = tpsSrc.tps.mean;
    out.push({
      level: v >= 40 ? 'good' : v >= 20 ? 'info' : v >= 10 ? 'warn' : 'bad',
      title: `解码吞吐 ${fmtNum(v)} tokens/s`,
      detail:
        v >= 40
          ? '生成速度较快，长文本输出体验好。'
          : v >= 20
            ? '生成速度中等，满足一般对话需求。'
            : '生成速度偏慢，瓶颈多在解码算力或输出带宽，长文本场景体验较差。',
    });
  }

  // ITL（token 间延迟）：用户感知的「打字速度」，取基线（单并发最纯净）
  if (base && base.itl.ok > 0) {
    const v = base.itl.p50;
    const p95 = base.itl.p95;
    out.push({
      level: v <= 50 ? 'good' : v <= 100 ? 'info' : v <= 200 ? 'warn' : 'bad',
      title: `Token 间延迟 P50 ${fmtMs(v)}`,
      detail: `${
        v <= 50
          ? '流式输出流畅，逐 token 推送节奏好。'
          : v <= 100
            ? '打字速度中等，对话可接受。'
            : '流式有明显卡顿感，长输出场景体验差。'
      }${p95 > v * 3 ? ` P95 达 ${fmtMs(p95)}，波动较大，可能存在解码后段掉速或调度抖动。` : ''}`,
    });
  }

  // SLO 达标率（goodput）：汇总各套件，反映「多少请求满足服务等级目标」
  const withSlo = suites.filter((s) => s.slo && s.slo.total > 0);
  if (withSlo.length) {
    const total = withSlo.reduce((a, s) => a + s.slo!.total, 0);
    const meet = withSlo.reduce((a, s) => a + s.slo!.meet, 0);
    const rate = total > 0 ? (meet / total) * 100 : 0;
    const th = withSlo[0].slo!;
    out.push({
      level: rate >= 99 ? 'good' : rate >= 95 ? 'info' : rate >= 85 ? 'warn' : 'bad',
      title: `SLO 达标率 ${fmtPct(rate, 0)}`,
      detail: `目标：TTFT ≤ ${fmtMs(th.ttftMs)} 且 ITL ≤ ${fmtMs(th.itlMs)}。${meet}/${total} 个成功请求达标。${
        rate >= 95 ? '服务等级目标基本达成。' : '达标率偏低，说明高负载下延迟或卡顿超出服务等级目标。'
      }`,
    });
  }

  // 错误
  const errs = errorBreakdown(allRecords);
  if (errs.length) {
    const total = errs.reduce((a, e) => a + e.count, 0);
    const rateLimit = errs.filter((e) => /429|限流|rate/i.test(e.label)).reduce((a, e) => a + e.count, 0);
    out.push({
      level: total / Math.max(1, allRecords.length) > 0.2 ? 'bad' : 'warn',
      title: `性能测试出现 ${total} 次失败`,
      detail: `错误分布：${errs.map((e) => `${e.label} × ${e.count}`).join('，')}。${
        rateLimit ? '检测到限流（429），建议降低并发或提升配额。' : ''
      }`,
    });
  }

  // 并发
  if (conc && conc.total.count > 0) {
    const sr = conc.total.successRate;
    out.push({
      level: sr >= 99 ? 'good' : sr >= 95 ? 'info' : sr >= 85 ? 'warn' : 'bad',
      title: `并发压测成功率 ${fmtPct(sr, 0)}`,
      detail:
        sr >= 99
          ? '各并发级别下请求基本全部成功，服务端容量充足。'
          : '并发升高后出现失败或超时，可能存在限流、连接池不足或后端算力瓶颈。',
    });
    for (const n of conc.notes) {
      if (/扩展|负扩展/.test(n)) {
        out.push({ level: /负扩展|有限/.test(n) ? 'warn' : 'good', title: '并发扩展性', detail: n });
      }
    }
  }

  // 稳定性
  if (stab && stab.total.count > 0) {
    for (const n of stab.notes) {
      if (/漂移|增加|下降/.test(n)) {
        out.push({ level: 'warn', title: '延迟漂移', detail: n });
      }
    }
  }

  // 比例×并发容量
  const cap = suites.find((s) => s.id === 'capacity');
  if (cap?.capacity && cap.capacity.profiles.length) {
    const c = cap.capacity;
    for (const pr of c.profiles) {
      const full = pr.maxOkConcurrency >= c.maxLevelTested && c.maxLevelTested > 0;
      out.push({
        level: pr.maxOkConcurrency === 0 ? 'bad' : full ? 'good' : 'info',
        title: `${pr.name}（输入:输出 ≈ ${pr.actualRatio}）可用并发 ${pr.maxOkConcurrency || '不达标'}`,
        detail:
          pr.maxOkConcurrency === 0
            ? `${pr.limitReason}。该比例下无法在达标线内稳定提供服务，需降低并发或提升配额。`
            : `在达标线内可支撑并发 ${pr.maxOkConcurrency}，对应 RPM ${fmtRate(pr.atRpm)}、TPM ${fmtRate(pr.atTpm)}；峰值 TPM ${fmtRate(pr.peakTpm)}（并发 ${pr.peakTpmConcurrency}）。${pr.limitReason}。`,
      });
    }
    out.push({
      level: c.peakTpm >= 120000 ? 'good' : c.peakTpm >= 30000 ? 'info' : 'warn',
      title: `峰值吞吐 ${fmtRate(c.peakTpm)} TPM · ${fmtRate(c.peakRpm)} RPM`,
      detail: `全部画像与并发级别中观测到的最大吞吐。换算为量级：每分钟约 ${fmtRate(c.peakTpm)} tokens、${fmtRate(c.peakRpm)} 次请求；按 60 分钟计约 ${fmtRate(c.peakTpm * 60)} tokens/小时。实际配额请以服务商公布的 TPM/RPM 限额为准。`,
    });
  }

  // 长上下文
  if (ctx && ctx.table) {
    const miss = ctx.table.rows.filter((r) => r[4] === '未命中');
    const fail = ctx.table.rows.filter((r) => r[4] === '失败');
    if (miss.length) {
      out.push({
        level: 'warn',
        title: '长上下文信息提取失败',
        detail: `目标长度 ${miss.map((r) => r[0]).join('、')} 时未能正确提取埋入的关键信息，长文本检索准确度不足。`,
      });
    }
    if (fail.length) {
      out.push({
        level: 'bad',
        title: '长上下文请求报错',
        detail: `目标长度 ${fail.map((r) => r[0]).join('、')} 的请求失败：${fail
          .map((r) => String(r[5]).slice(0, 80))
          .join('；')}。可能是模型上下文窗口不足。`,
      });
    } else if (ctx.total.count > 0) {
      out.push({
        level: 'good',
        title: '长上下文处理正常',
        detail: `在 ${ctx.table.rows.map((r) => r[0]).join('、')} 长度下均成功返回，且关键信息提取准确。`,
      });
    }
  }

  // 上下文长度探测
  const probeSuite = suites.find((s) => s.id === 'context-probe');
  if (probeSuite?.probe) {
    const pr = probeSuite.probe;
    if (pr.maxOkTokens > 0) {
      out.push({
        level: pr.maxOkTokens >= 128000 ? 'good' : pr.maxOkTokens >= 32000 ? 'info' : 'warn',
        title: `最大可用上下文约 ${fmtRate(pr.maxOkTokens)} tokens`,
        detail: `在 ${pr.probes} 次探测中，${fmtRate(pr.maxOkTokens)} tokens 可稳定返回${
          pr.firstFailTarget ? `，≈${pr.firstFailTarget} tokens 时超出窗口` : ''
        }。该长度下预填充吞吐 ${fmtNum(pr.prefillTps)} tok/s。${
          pr.declaredLimit
            ? `服务端声明上限为 ${fmtRate(pr.declaredLimit)} tokens。`
            : '服务端未在报错中给出具体上限。'
        }${pr.inconclusive ? '注意：探测过程中遇到非超窗错误，结论可能偏低。' : ''}`,
      });
    } else {
      out.push({
        level: 'warn',
        title: '未能测出可用上下文长度',
        detail: `${pr.stoppedReason || '起始长度即失败'}。建议检查模型 ID、上下文配额或降低探测起始长度后重试。`,
      });
    }
  }

  // 超长任务
  const ltSuite = suites.find((s) => s.id === 'long-task');
  if (ltSuite?.longTask) {
    const lts = ltSuite.longTask;
    if (lts.inputMaxTokens > 0) {
      out.push({
        level: lts.inputPrefillTps >= 2000 ? 'good' : lts.inputPrefillTps >= 800 ? 'info' : 'warn',
        title: `长输入预填充吞吐 ${fmtNum(lts.inputPrefillTps)} tok/s`,
        detail: `在 ${fmtRate(lts.inputMaxTokens)} tokens 输入下测得。预填充吞吐决定长文档/RAG 场景的首 token 等待时间，数值越高体验越好。${
          lts.inputAllOk ? '' : '部分长输入请求失败或超窗，详见套件明细。'
        }`,
      });
    }
    if (lts.outputTokens > 0) {
      out.push({
        level: lts.outputDecayPct > 30 ? 'warn' : lts.outputDecayPct > 15 ? 'info' : 'good',
        title: `长输出 ${fmtNum(lts.outputTps)} tok/s，后段衰减 ${fmtNum(Math.max(0, lts.outputDecayPct))}%`,
        detail: `目标 ${lts.outputTarget} tokens 实际输出 ${lts.outputTokens} tokens。${
          lts.outputDecayPct > 15
            ? '长任务后段明显掉速，可能受 KV Cache 增长、显存带宽或服务端调度影响，超长生成场景需预留更多时间。'
            : '全程吞吐稳定，适合长报告、代码生成等长输出任务。'
        }${lts.truncated ? '输出达到 max_tokens 上限被截断，属预期行为。' : ''}`,
      });
    }
  }

  // 功能
  if (funcResults.length) {
    const failed = funcResults.filter((r) => !r.ok);
    const weak = funcResults.filter((r) => r.ok && r.score < 0.8);
    const byCat = new Map<string, { sum: number; w: number; names: string[] }>();
    for (const r of funcResults) {
      const cur = byCat.get(r.category) ?? { sum: 0, w: 0, names: [] };
      cur.sum += r.score * r.weight;
      cur.w += r.weight;
      if (r.score < 0.8) cur.names.push(r.name);
      byCat.set(r.category, cur);
    }
    const weakCats = [...byCat.entries()]
      .map(([cat, v]) => ({ cat, avg: v.w ? v.sum / v.w : 0, names: v.names }))
      .filter((c) => c.avg < 0.8)
      .sort((a, b) => a.avg - b.avg);

    out.push({
      level: score.funcScore >= 85 ? 'good' : score.funcScore >= 70 ? 'info' : 'warn',
      title: `功能测试得分 ${score.funcScore}`,
      detail: `共 ${funcResults.length} 项，通过 ${funcResults.filter((r) => r.passed).length} 项，部分通过 ${
        weak.length
      } 项，失败 ${failed.length} 项。`,
    });

    if (failed.length) {
      out.push({
        level: 'bad',
        title: `${failed.length} 项功能用例请求失败`,
        detail: `${failed.map((r) => r.name).join('、')}。${failed[0].error ?? ''}`,
      });
    }
    for (const c of weakCats.slice(0, 4)) {
      out.push({
        level: c.avg < 0.5 ? 'bad' : 'warn',
        title: `薄弱维度：${c.cat}（${Math.round(c.avg * 100)}%）`,
        detail: `待改进用例：${c.names.join('、')}。可展开报告中的用例明细查看模型实际输出。`,
      });
    }
  }

  // token 估算提示
  if (allRecords.some((r) => r.ok && r.tokensEstimated)) {
    out.push({
      level: 'info',
      title: '部分 token 数为估算值',
      detail: '接口未返回 usage 字段，吞吐指标由本地估算得到，仅供参考。建议开启流式并确认服务端支持 stream_options。',
    });
  }

  // KVV 契约预检：放在最后，作为「分数是否可比」的前提
  if (kvvSuites.length) {
    const gate = kvvGate(kvvSuites);
    const t = gate.totals;
    out.push({
      level: gate.passed ? 'good' : 'bad',
      title: gate.passed
        ? `KVV 契约预检通过（${t.pass} 项断言）`
        : `KVV 契约预检未通过（失败 ${t.fail} · 基础设施错误 ${t.infra_error}）`,
      detail: gate.passed
        ? `${gate.reason}。当前接口按同一套协议工作，性能与功能分数具备与其他端点横向比较的基础。`
        : `${gate.reason}。这不代表模型能力为零，而是说明接口实现与契约存在偏差；在修复并重跑预检之前，本报告的性能与功能分数不宜与通过预检的端点并列比较。`,
    });

    for (const s of kvvSuites) {
      if (!s.counts.fail) continue;
      const failed = s.checks.filter((c) => c.status === 'fail').slice(0, 4);
      out.push({
        level: 'warn',
        title: `${s.name}：${s.counts.fail} 项契约断言失败`,
        detail: `${failed.map((c) => `${c.name}（期望 ${c.expect ?? '—'}，实际 ${c.got ?? '—'}）`).join('；')}${
          s.counts.fail > failed.length ? ` 等共 ${s.counts.fail} 项` : ''
        }。详见报告中的契约预检明细。`,
      });
    }

    if (t.infra_error) {
      out.push({
        level: 'warn',
        title: `${t.infra_error} 项因网络或服务端错误无法判断`,
        detail:
          '出现 429、5xx 或网络层失败时，结论不可信。应先降低并发、排查连接层，再重跑预检；不要把这类错误记成契约失败，也不要当作通过。',
      });
    }
    if (t.blocked) {
      out.push({
        level: 'info',
        title: `${t.blocked} 项被外部依赖阻塞`,
        detail: 'BLOCKED 表示数据、权限或环境阻止了运行，不等于通过，也不应计入能力得分。',
      });
    }
  }

  // 供应商接入验收：协议/契约层的准入结论
  if (accSuites.length) {
    const gate = accGate(accSuites);
    const t = gate.totals;
    out.push({
      level: gate.passed ? 'good' : 'bad',
      title: gate.passed
        ? `接入验收通过（${t.pass} 项自动断言）`
        : `接入验收未通过（失败 ${t.fail} · 基础设施错误 ${t.infra_error}）`,
      detail: gate.passed
        ? `${gate.reason}。接口在鉴权、错误格式、结构化输出、工具调用、usage 结构、多轮、思考开关等协议项上满足统一验收标准。${t.manual ? `仍有 ${t.manual} 项供应商策略待人工确认。` : ''}`
        : `${gate.reason}。请先修复失败项或排查环境后重跑验收，再进入能力评分对比。`,
    });
    for (const s of accSuites) {
      if (!s.counts.fail) continue;
      const failed = s.checks.filter((c) => c.status === 'fail').slice(0, 3);
      out.push({
        level: 'warn',
        title: `${s.name}：${s.counts.fail} 项验收断言失败`,
        detail: `${failed.map((c) => c.name).join('；')}${s.counts.fail > failed.length ? ` 等共 ${s.counts.fail} 项` : ''}。详见报告中的验收明细。`,
      });
    }
  }

  return out;
}
