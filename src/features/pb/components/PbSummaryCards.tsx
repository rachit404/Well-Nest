'use client';

import { useMemo, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { SelectInput } from '@/components/ui/form-controls';
import {
  aggregatePbChartEntries,
  filterPbChartEntries,
  splitPbChartLineSegments,
  type PbChartEntry,
  type PbChartInterval,
  type PbChartPoint,
  type PbChartRange,
} from '@/features/pb/lib/pb-chart';
import { usePbAmounts } from './PbDisplay';


// Fixed SVG coordinate space; the chart stretches to its container. `non-scaling-stroke`
// keeps the line crisp even when the viewBox is stretched non-uniformly.
const CHART_WIDTH = 640;
const CHART_HEIGHT = 190;
const PLOT_TOP = 14;
const PLOT_BOTTOM = 150;
const PLOT_PADDING = 12;
const PIE_RADIUS = 58;
const PIE_CIRCUMFERENCE = 2 * Math.PI * PIE_RADIUS;

function formatChartDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

const RANGE_LABELS: Record<PbChartRange, string> = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '12m': 'Last 12 months',
  '5y': 'Last 5 years',
  all: 'All time',
};

const INTERVAL_LABELS: Record<PbChartInterval, string> = {
  day: 'Daily',
  week: 'Weekly',
  month: 'Monthly',
  year: 'Yearly',
};

type ChartType = 'line' | 'bar' | 'pie' | 'area';
type RenderPoint = PbChartPoint & { x: number; net: number; netY: number };

/** Cash-flow charts with date aggregation and a hover ledger. */
export function PbSummaryCards({ entries, source }: { entries: PbChartEntry[]; source?: React.ReactNode }) {
  const { hidden, money: formatStatementAmount } = usePbAmounts();
  const [hovered, setHovered] = useState<number | null>(null);
  const [pieHovered, setPieHovered] = useState<'deposits' | 'withdrawals' | null>(null);
  const [range, setRange] = useState<PbChartRange>('all');
  const [interval, setInterval] = useState<PbChartInterval>('day');
  const [chartType, setChartType] = useState<ChartType>('line');

  const rangeEntries = useMemo(() => filterPbChartEntries(entries, range), [entries, range]);
  const buckets = useMemo(() => aggregatePbChartEntries(rangeEntries, interval), [rangeEntries, interval]);

  const totals = useMemo(() => {
    const deposits = rangeEntries.reduce((sum, entry) => sum + entry.deposits, 0);
    const withdrawals = rangeEntries.reduce((sum, entry) => sum + entry.withdrawals, 0);
    const overlaps = rangeEntries.filter((entry) => entry.isOverlap).length;
    return { deposits, withdrawals, overlaps, net: deposits - withdrawals };
  }, [rangeEntries]);

  const chart = useMemo(() => {
    const maxAbsNet = buckets.reduce(
      (max, point) => Math.max(max, Math.abs(point.deposits - point.withdrawals)),
      0,
    ) || 1;
    const maxGross = buckets.reduce(
      (max, point) => Math.max(max, point.deposits, point.withdrawals),
      0,
    ) || 1;
    const step = buckets.length > 1
      ? (CHART_WIDTH - PLOT_PADDING * 2) / (buckets.length - 1)
      : 0;
    const baseline = (PLOT_TOP + PLOT_BOTTOM) / 2;
    const points: RenderPoint[] = buckets.map((point, index) => ({
      ...point,
      net: point.deposits - point.withdrawals,
      x: buckets.length === 1 ? CHART_WIDTH / 2 : PLOT_PADDING + index * step,
      netY: baseline - ((point.deposits - point.withdrawals) / maxAbsNet) * (baseline - PLOT_TOP),
    }));
    return { points, baseline, maxGross };
  }, [buckets]);

  const hoveredPoint = hovered === null ? null : chart.points[hovered] ?? null;
  const firstPoint = chart.points[0];
  const lastPoint = chart.points.at(-1);
  const lineSegments = splitPbChartLineSegments(
    chart.points.map(({ x, net, netY }) => ({ x, net, y: netY })),
  );
  const hoveredDepositY = hoveredPoint
    ? PLOT_BOTTOM - (hoveredPoint.deposits / chart.maxGross) * (PLOT_BOTTOM - PLOT_TOP)
    : PLOT_BOTTOM;
  const hoveredWithdrawalY = hoveredPoint
    ? PLOT_BOTTOM - (hoveredPoint.withdrawals / chart.maxGross) * (PLOT_BOTTOM - PLOT_TOP)
    : PLOT_BOTTOM;
  const tooltipAnchorY = hoveredPoint && chartType === 'bar'
    ? Math.min(hoveredDepositY, hoveredWithdrawalY)
    : hoveredPoint?.netY ?? PLOT_BOTTOM;

  const trackPointer = (clientX: number, target: HTMLDivElement) => {
    const rect = target.getBoundingClientRect();
    if (rect.width === 0 || chart.points.length === 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    setHovered(Math.round(ratio * (chart.points.length - 1)));
  };

  return (
    <section aria-label="Cash flow summary" className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Cash flow</h2>{source}
          <p className="mt-0.5 text-xs text-muted-foreground">Net deposits minus withdrawals by period.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SelectInput
            aria-label="Date range"
            value={range}
            onChange={(event) => {
              setRange(event.target.value as PbChartRange);
              setHovered(null);
            }}
            className="w-auto min-w-28"
          >
            {Object.entries(RANGE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </SelectInput>
          <SelectInput
            aria-label="Group chart by"
            value={interval}
            onChange={(event) => {
              setInterval(event.target.value as PbChartInterval);
              setHovered(null);
            }}
            className="w-auto min-w-24"
          >
            {Object.entries(INTERVAL_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </SelectInput>
          <SelectInput
            aria-label="Chart type"
            value={chartType}
            onChange={(event) => {
              setChartType(event.target.value as ChartType);
              setHovered(null);
              setPieHovered(null);
            }}
            className="w-auto min-w-20"
          >
            <option value="line">Line</option>
            <option value="bar">Bar</option>
            <option value="pie">Pie</option>
            <option value="area">Area</option>
          </SelectInput>
          {totals.overlaps > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 text-[11px] font-medium text-warning">
              <TriangleAlert aria-hidden="true" className="size-3.5" />
              {totals.overlaps} overlap{totals.overlaps === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
        {(chartType === 'line' || chartType === 'area'
          ? [
            { label: 'Positive net flow', color: 'bg-success' },
            { label: 'Negative net flow', color: 'bg-danger' },
          ]
          : [
            { label: 'Deposits', color: 'bg-success' },
            { label: 'Withdrawals', color: 'bg-danger' },
          ]).map(({ label, color }) => (
          <span key={label} className="flex items-center gap-1.5 text-muted-foreground">
            <span className={`size-2.5 rounded-full ${color}`} aria-hidden="true" />
            {label}
          </span>
        ))}
      </div>

      <div className="relative h-40 w-full">
        {hidden ? <div className="grid h-full place-items-center rounded-lg bg-muted/40 text-sm text-muted-foreground">Amounts hidden</div> : chart.points.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
            {entries.length === 0 ? 'No statement entries to chart yet.' : `No entries in ${RANGE_LABELS[range].toLowerCase()}.`}
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            preserveAspectRatio="none"
            className="h-full w-full"
            role="img"
            aria-label={`Cash flow ${chartType} chart, ${INTERVAL_LABELS[interval].toLowerCase()}, ${RANGE_LABELS[range].toLowerCase()}`}
          >
            {chartType === 'pie' ? (
              <>
                <circle
                  cx={CHART_WIDTH / 2}
                  cy={CHART_HEIGHT / 2}
                  r={PIE_RADIUS}
                  fill="none"
                  className="stroke-danger"
                  strokeWidth={24}
                  onMouseEnter={() => setPieHovered('withdrawals')}
                  onMouseLeave={() => setPieHovered(null)}
                />
                {totals.deposits + totals.withdrawals > 0 ? (
                  <circle
                    cx={CHART_WIDTH / 2}
                    cy={CHART_HEIGHT / 2}
                    r={PIE_RADIUS}
                    fill="none"
                    className="stroke-success"
                    strokeWidth={24}
                    strokeDasharray={`${(totals.deposits / (totals.deposits + totals.withdrawals)) * PIE_CIRCUMFERENCE} ${PIE_CIRCUMFERENCE}`}
                    transform={`rotate(-90 ${CHART_WIDTH / 2} ${CHART_HEIGHT / 2})`}
                    onMouseEnter={() => setPieHovered('deposits')}
                    onMouseLeave={() => setPieHovered(null)}
                  />
                ) : null}
                <text x={CHART_WIDTH / 2} y={CHART_HEIGHT / 2} textAnchor="middle" dominantBaseline="middle" className="fill-muted-foreground text-xs">
                  Cash flow mix
                </text>
              </>
            ) : (
              <>
                {chartType === 'line' || chartType === 'area' ? (
                  <>
                    {chartType === 'area' ? lineSegments.map((segment) => (
                      <polygon
                        key={segment.key}
                        points={`${segment.x1},${chart.baseline} ${segment.x1},${segment.y1} ${segment.x2},${segment.y2} ${segment.x2},${chart.baseline}`}
                        className={segment.positive ? 'fill-success' : 'fill-danger'}
                        fillOpacity={0.16}
                      />
                    )) : null}
                    <line
                      x1={0}
                      y1={chart.baseline}
                      x2={CHART_WIDTH}
                      y2={chart.baseline}
                      className="stroke-border"
                      strokeWidth={1}
                      vectorEffect="non-scaling-stroke"
                    />
                    {lineSegments.map((segment) => (
                      <line
                        key={segment.key}
                        x1={segment.x1}
                        y1={segment.y1}
                        x2={segment.x2}
                        y2={segment.y2}
                        className={segment.positive ? 'stroke-success' : 'stroke-danger'}
                        strokeWidth={2}
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    ))}
                    {chart.points.length === 1 && firstPoint ? (
                      <circle
                        cx={firstPoint.x}
                        cy={firstPoint.netY}
                        r={3}
                        className={firstPoint.net >= 0 ? 'fill-success' : 'fill-danger'}
                      />
                    ) : null}
                  </>
                ) : null}
                {chartType === 'bar' ? chart.points.map((point) => {
                  const spacing = chart.points.length > 1
                    ? (CHART_WIDTH - PLOT_PADDING * 2) / (chart.points.length - 1)
                    : CHART_WIDTH / 3;
                  const barWidth = Math.max(1, Math.min(12, spacing * 0.28));
                  const depositY = PLOT_BOTTOM - (point.deposits / chart.maxGross) * (PLOT_BOTTOM - PLOT_TOP);
                  const withdrawalY = PLOT_BOTTOM - (point.withdrawals / chart.maxGross) * (PLOT_BOTTOM - PLOT_TOP);
                  return (
                    <g key={point.key}>
                      <rect
                        x={point.x - barWidth - 1}
                        y={depositY}
                        width={barWidth}
                        height={PLOT_BOTTOM - depositY}
                        className="fill-success"
                        rx={1}
                      />
                      <rect
                        x={point.x + 1}
                        y={withdrawalY}
                        width={barWidth}
                        height={PLOT_BOTTOM - withdrawalY}
                        className="fill-danger"
                        rx={1}
                      />
                    </g>
                  );
                }) : null}
              </>
            )}
          </svg>
        )}

        {!hidden && firstPoint ? (
          <>
            <span className="pointer-events-none absolute bottom-0 left-1 text-[10px] text-muted-foreground">{firstPoint.label}</span>
            {lastPoint && lastPoint.key !== firstPoint.key ? (
              <span className="pointer-events-none absolute bottom-0 right-1 text-[10px] text-muted-foreground">{lastPoint.label}</span>
            ) : null}
          </>
        ) : null}

        {!hidden && chart.points.length > 0 && chartType !== 'pie' ? (
          <>
            <div
              className="absolute inset-0 cursor-crosshair"
              onMouseMove={(event) => trackPointer(event.clientX, event.currentTarget)}
              onMouseLeave={() => setHovered(null)}
            />
            {hoveredPoint ? (
              <>
                <div
                  className="pointer-events-none absolute inset-y-0 w-px bg-border"
                  style={{ left: `${(hoveredPoint.x / CHART_WIDTH) * 100}%` }}
                />
                {chartType === 'bar' ? (
                  <>
                    <div
                      className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-success"
                      style={{ left: `${(hoveredPoint.x / CHART_WIDTH) * 100}%`, top: `${(hoveredDepositY / CHART_HEIGHT) * 100}%` }}
                    />
                    <div
                      className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-danger"
                      style={{ left: `${(hoveredPoint.x / CHART_WIDTH) * 100}%`, top: `${(hoveredWithdrawalY / CHART_HEIGHT) * 100}%` }}
                    />
                  </>
                ) : (
                  <div
                    className={`pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface ${hoveredPoint.net >= 0 ? 'bg-success' : 'bg-danger'}`}
                    style={{ left: `${(hoveredPoint.x / CHART_WIDTH) * 100}%`, top: `${(hoveredPoint.netY / CHART_HEIGHT) * 100}%` }}
                  />
                )}
                <div
                  className="pointer-events-none absolute z-20 w-max max-w-[15rem] rounded-lg border border-border bg-surface px-3 py-2 shadow-lg"
                  style={{
                    left: `${(hoveredPoint.x / CHART_WIDTH) * 100}%`,
                    top: `${(tooltipAnchorY / CHART_HEIGHT) * 100}%`,
                    transform: 'translate(-50%, calc(-100% - 0.75rem))',
                  }}
                >
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {formatChartDate(hoveredPoint.startDate)}
                    {hoveredPoint.startDate !== hoveredPoint.endDate ? ` – ${formatChartDate(hoveredPoint.endDate)}` : ''}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground">
                    <span className="size-2 rounded-full bg-success" aria-hidden="true" />
                    Deposits ₹{formatStatementAmount(hoveredPoint.deposits)}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground">
                    <span className="size-2 rounded-full bg-danger" aria-hidden="true" />
                    Withdrawals ₹{formatStatementAmount(hoveredPoint.withdrawals)}
                  </p>
                  <p className={`mt-1 border-t border-border pt-1 text-[11px] font-semibold tabular-nums ${hoveredPoint.deposits >= hoveredPoint.withdrawals ? 'text-success' : 'text-danger'}`}>
                    Net ₹{formatStatementAmount(hoveredPoint.deposits - hoveredPoint.withdrawals)}
                  </p>
                  <p className="mt-0.5 text-[10px] tabular-nums text-muted-foreground">
                    Closing balance ₹{formatStatementAmount(hoveredPoint.balance)}
                  </p>
                </div>
              </>
            ) : null}
          </>
        ) : null}

        {!hidden && chartType === 'pie' && pieHovered ? (
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 w-max -translate-x-1/2 -translate-y-1/2 rounded-lg border border-border bg-surface px-3 py-2 text-center shadow-lg">
            <p className="text-[11px] font-medium text-muted-foreground">{RANGE_LABELS[range]}</p>
            <p className={`mt-0.5 text-sm font-semibold tabular-nums ${pieHovered === 'deposits' ? 'text-success' : 'text-danger'}`}>
              {pieHovered === 'deposits' ? 'Deposits' : 'Withdrawals'} ₹{formatStatementAmount(totals[pieHovered])}
            </p>
            <p className="mt-0.5 text-[10px] tabular-nums text-muted-foreground">
              Net ₹{formatStatementAmount(totals.net)}
            </p>
          </div>
        ) : null}

      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2">
        <span className="text-xs font-medium text-muted-foreground">Net cash flow · {RANGE_LABELS[range].toLowerCase()}</span>
        <span className={`text-sm font-semibold tabular-nums ${totals.net >= 0 ? 'text-success' : 'text-danger'}`}>
          ₹{formatStatementAmount(totals.net)}
        </span>
      </div>
    </section>
  );
}
