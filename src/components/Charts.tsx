// 轻量 SVG 图表组件（无第三方依赖），颜色全部走报告 CSS 变量，便于导出为独立 HTML

import type { ReactNode } from 'react';

export const CHART_COLORS = [
  'var(--rb-c1)',
  'var(--rb-c2)',
  'var(--rb-c3)',
  'var(--rb-c4)',
  'var(--rb-c5)',
];

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const exp = Math.floor(Math.log10(v));
  const base = 10 ** exp;
  const frac = v / base;
  const nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 5 ? 5 : 10;
  return nice * base;
}

function shortNum(v: number): string {
  if (Math.abs(v) >= 10000) return `${(v / 1000).toFixed(0)}k`;
  if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(1)}k`;
  if (Number.isInteger(v)) return String(v);
  return v.toFixed(1);
}

function Legend({ series }: { series: { name: string; color: string }[] }) {
  if (series.length < 2) return null;
  return (
    <div className="rb-legend">
      {series.map((s) => (
        <span key={s.name}>
          <i style={{ background: s.color }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}

export function ChartFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rb-chart">
      <div className="rb-chart-title">{title}</div>
      {children}
    </div>
  );
}

export function ScoreDonut({
  value,
  label,
  size = 118,
  color = 'var(--rb-c1)',
}: {
  value: number;
  label: string;
  size?: number;
  color?: string;
}) {
  const stroke = 11;
  const r = size / 2 - stroke;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const dash = (c * pct) / 100;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label} ${pct}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--rb-line)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${dash} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x={size / 2}
        y={size / 2 + 2}
        textAnchor="middle"
        style={{ fontSize: 24, fontWeight: 700, fill: 'var(--rb-ink)' }}
      >
        {Math.round(value)}
      </text>
      <text
        x={size / 2}
        y={size / 2 + 20}
        textAnchor="middle"
        style={{ fontSize: 11, fill: 'var(--rb-ink3)' }}
      >
        {label}
      </text>
    </svg>
  );
}

export interface ChartSeries {
  name: string;
  values: number[];
  color?: string;
}

export function BarGroup({
  categories,
  series,
  unit,
  title,
  height = 210,
}: {
  categories: (string | number)[];
  series: ChartSeries[];
  unit: string;
  title: string;
  height?: number;
}) {
  const W = 640;
  const pad = { l: 48, r: 12, t: 16, b: 28 };
  const plotW = W - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;
  const all = series.flatMap((s) => s.values);
  const max = niceMax(Math.max(1, ...all));
  const ticks = 4;
  const groupW = plotW / Math.max(1, categories.length);
  const gap = 4;
  const barW = Math.max(6, Math.min(40, (groupW * 0.72 - gap * (series.length - 1)) / series.length));
  const colored = series.map((s, i) => ({ ...s, color: s.color ?? CHART_COLORS[i % CHART_COLORS.length] }));

  return (
    <ChartFrame title={`${title}（${unit}）`}>
      <Legend series={colored} />
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ maxWidth: W }} role="img">
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const v = (max / ticks) * i;
          const y = pad.t + plotH - (v / max) * plotH;
          return (
            <g key={i}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} className="rb-grid" />
              <text x={pad.l - 6} y={y + 3} textAnchor="end" className="rb-axis">
                {shortNum(v)}
              </text>
            </g>
          );
        })}
        {categories.map((cat, i) => {
          const totalW = series.length * barW + gap * (series.length - 1);
          const startX = pad.l + groupW * i + groupW / 2 - totalW / 2;
          return (
            <g key={`${cat}-${i}`}>
              {colored.map((s, j) => {
                const v = s.values[i] ?? 0;
                const h = (v / max) * plotH;
                const x = startX + j * (barW + gap);
                const y = pad.t + plotH - h;
                return (
                  <g key={s.name}>
                    <rect x={x} y={y} width={barW} height={Math.max(1, h)} rx={3} fill={s.color} />
                    {barW >= 16 && (
                      <text x={x + barW / 2} y={y - 4} textAnchor="middle" className="rb-axis">
                        {shortNum(v)}
                      </text>
                    )}
                  </g>
                );
              })}
              <text x={pad.l + groupW * i + groupW / 2} y={height - 8} textAnchor="middle" className="rb-axis">
                {cat}
              </text>
            </g>
          );
        })}
      </svg>
    </ChartFrame>
  );
}

export function LineChart({
  labels,
  series,
  unit,
  title,
  height = 210,
}: {
  labels: (string | number)[];
  series: ChartSeries[];
  unit: string;
  title: string;
  height?: number;
}) {
  const W = 640;
  const pad = { l: 48, r: 14, t: 16, b: 28 };
  const plotW = W - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const ticks = 4;
  const n = Math.max(1, labels.length);
  const xAt = (i: number) => pad.l + (n === 1 ? plotW / 2 : (plotW * i) / (n - 1));
  const yAt = (v: number) => pad.t + plotH - (v / max) * plotH;
  const colored = series.map((s, i) => ({ ...s, color: s.color ?? CHART_COLORS[i % CHART_COLORS.length] }));
  const labelStep = Math.max(1, Math.ceil(n / 10));

  return (
    <ChartFrame title={`${title}（${unit}）`}>
      <Legend series={colored} />
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ maxWidth: W }} role="img">
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const v = (max / ticks) * i;
          const y = yAt(v);
          return (
            <g key={i}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} className="rb-grid" />
              <text x={pad.l - 6} y={y + 3} textAnchor="end" className="rb-axis">
                {shortNum(v)}
              </text>
            </g>
          );
        })}
        {labels.map((l, i) =>
          i % labelStep === 0 || i === n - 1 ? (
            <text key={`${l}-${i}`} x={xAt(i)} y={height - 8} textAnchor="middle" className="rb-axis">
              {l}
            </text>
          ) : null,
        )}
        {colored.map((s) => {
          const pts = s.values.map((v, i) => `${xAt(i)},${yAt(v)}`).join(' ');
          return (
            <g key={s.name}>
              <polyline
                points={pts}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {s.values.map((v, i) => (
                <circle key={i} cx={xAt(i)} cy={yAt(v)} r={2.6} fill={s.color} />
              ))}
            </g>
          );
        })}
      </svg>
    </ChartFrame>
  );
}

export function Histogram({
  values,
  unit,
  title,
  height = 180,
}: {
  values: number[];
  unit: string;
  title: string;
  height?: number;
}) {
  if (values.length < 2) return null;
  const W = 640;
  const pad = { l: 40, r: 12, t: 16, b: 28 };
  const plotW = W - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const binCount = Math.max(4, Math.min(12, Math.round(Math.sqrt(values.length))));
  const span = max - min || 1;
  const binW = span / binCount;
  const counts = new Array(binCount).fill(0) as number[];
  for (const v of values) {
    const idx = Math.min(binCount - 1, Math.floor((v - min) / binW));
    counts[idx]++;
  }
  const maxCount = niceMax(Math.max(1, ...counts));
  const barW = plotW / binCount;

  return (
    <ChartFrame title={`${title}（${unit}，n=${values.length}）`}>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ maxWidth: W }} role="img">
        {Array.from({ length: 3 }, (_, i) => {
          const v = Math.round((maxCount / 2) * i);
          const y = pad.t + plotH - (v / maxCount) * plotH;
          return (
            <g key={i}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} className="rb-grid" />
              <text x={pad.l - 6} y={y + 3} textAnchor="end" className="rb-axis">
                {v}
              </text>
            </g>
          );
        })}
        {counts.map((c, i) => {
          const h = (c / maxCount) * plotH;
          return (
            <g key={i}>
              <rect
                x={pad.l + barW * i + barW * 0.12}
                y={pad.t + plotH - h}
                width={barW * 0.76}
                height={Math.max(1, h)}
                rx={3}
                fill="var(--rb-c1)"
                opacity={0.85}
              />
              <text x={pad.l + barW * i + barW / 2} y={height - 8} textAnchor="middle" className="rb-axis">
                {shortNum(min + binW * i)}
              </text>
            </g>
          );
        })}
        <text x={W - pad.r} y={height - 8} textAnchor="end" className="rb-axis">
          {shortNum(max)}
        </text>
      </svg>
    </ChartFrame>
  );
}

export function HBars({
  items,
}: {
  items: { label: string; value: number; max?: number; suffix?: string; color?: string }[];
}) {
  const max = Math.max(1, ...items.map((i) => i.max ?? i.value));
  return (
    <div>
      {items.map((it) => {
        const pct = Math.max(0, Math.min(100, (it.value / max) * 100));
        const color = it.color ?? (pct >= 80 ? 'var(--rb-c4)' : pct >= 60 ? 'var(--rb-c3)' : 'var(--rb-c5)');
        return (
          <div className="rb-hbar" key={it.label}>
            <span>{it.label}</span>
            <span className="rb-hbar-track">
              <span className="rb-hbar-fill" style={{ width: `${pct}%`, background: color }} />
            </span>
            <span className="rb-hbar-val">
              {Number.isInteger(it.value) ? it.value : it.value.toFixed(1)}
              {it.suffix ?? ''}
            </span>
          </div>
        );
      })}
    </div>
  );
}
