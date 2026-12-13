import { formatPaise } from '@/lib/money/inr';
import { cx } from '@/lib/utils/cx';

type MonthlyCashFlowChartProps = {
  months: {
    month: string;
    incomePaise: number;
    expensePaise: number;
    netPaise: number;
  }[];
};

const BAR_TONE_CLASSES = {
  success: 'bg-success',
  danger: 'bg-danger',
} as const;

const CHART_WIDTH = 720;
const CHART_HEIGHT = 248;
const CHART_LEFT = 82;
const CHART_RIGHT = 12;
const CHART_TOP = 16;
const CHART_BOTTOM = 196;
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthLabel(month: string, includeYear = false): string {
  const monthNumber = Number(month.slice(5, 7));
  const label = MONTH_LABELS[monthNumber - 1] ?? month;
  return includeYear ? `${label} '${month.slice(2, 4)}` : label;
}

function axisLabel(valuePaise: number): string {
  const rupees = Math.round(valuePaise) / 100;
  const shortValue = (value: number) => value.toFixed(1).replace(/\.0$/, '');

  if (rupees >= 10_000_000) return `₹${shortValue(rupees / 10_000_000)}Cr`;
  if (rupees >= 100_000) return `₹${shortValue(rupees / 100_000)}L`;
  if (rupees >= 1_000) return `₹${shortValue(rupees / 1_000)}K`;
  return formatPaise(Math.round(valuePaise));
}

function MonthlyBar({
  label,
  value,
  maxValue,
  tone,
}: {
  label: string;
  value: number;
  maxValue: number;
  tone: 'success' | 'danger';
}) {
  const width = maxValue > 0 ? (value / maxValue) * 100 : 0;

  return (
    <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
        <div className={cx('h-full rounded-full', BAR_TONE_CLASSES[tone])} style={{ width: `${width}%` }} />
      </div>
      <span className="min-w-16 text-right font-medium tabular-nums">{formatPaise(value)}</span>
    </div>
  );
}

export function MonthlyCashFlowChart({ months }: MonthlyCashFlowChartProps) {
  const maxValue = Math.max(0, ...months.flatMap(({ incomePaise, expensePaise }) => [incomePaise, expensePaise]));
  const plotWidth = CHART_WIDTH - CHART_LEFT - CHART_RIGHT;
  const plotHeight = CHART_BOTTOM - CHART_TOP;
  const groupWidth = plotWidth / Math.max(months.length, 1);
  const barWidth = 22;
  const barGap = 8;
  const ticks = [1, 0.5, 0];

  return (
    <section aria-labelledby="cash-flow-chart-heading" className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="cash-flow-chart-heading" className="font-semibold">Cash flow trend</h2>
          <p className="text-sm text-muted-foreground">Income and spending over the last six months</p>
        </div>
        <div role="group" aria-label="Chart legend" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-sm bg-success" />
            Income
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-sm bg-danger" />
            Spending
          </span>
        </div>
      </div>

      {maxValue === 0 ? (
        <p className="text-sm text-muted-foreground">No income or spending in the last six months.</p>
      ) : (
        <>
          <div className="hidden w-full md:block">
            <svg
              viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
              role="img"
              aria-labelledby="cash-flow-svg-title cash-flow-svg-description"
              className="mx-auto block h-auto w-full max-w-5xl"
            >
              <title id="cash-flow-svg-title">Monthly income and spending</title>
              <desc id="cash-flow-svg-description">
                Grouped bars compare income and spending for each of the last six months. The vertical scale is in Indian rupees.
              </desc>
              {ticks.map((tick) => {
                const y = CHART_BOTTOM - plotHeight * tick;
                const value = maxValue * tick;

                return (
                  <g key={tick}>
                    <line x1={CHART_LEFT} x2={CHART_WIDTH - CHART_RIGHT} y1={y} y2={y} stroke="var(--border)" />
                    <text
                      x={CHART_LEFT - 10}
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--muted-foreground)"
                      fontSize="12"
                    >
                      {axisLabel(value)}
                    </text>
                  </g>
                );
              })}
              {months.map(({ month, incomePaise, expensePaise }, index) => {
                const center = CHART_LEFT + groupWidth * (index + 0.5);
                const incomeHeight = (incomePaise / maxValue) * plotHeight;
                const expenseHeight = (expensePaise / maxValue) * plotHeight;
                const groupStart = center - (barWidth * 2 + barGap) / 2;

                return (
                  <g key={month}>
                    <rect
                      x={groupStart}
                      y={CHART_BOTTOM - incomeHeight}
                      width={barWidth}
                      height={incomePaise > 0 ? Math.max(incomeHeight, 2) : 0}
                      rx="3"
                      fill="var(--success)"
                    />
                    <rect
                      x={groupStart + barWidth + barGap}
                      y={CHART_BOTTOM - expenseHeight}
                      width={barWidth}
                      height={expensePaise > 0 ? Math.max(expenseHeight, 2) : 0}
                      rx="3"
                      fill="var(--danger)"
                    />
                    <text
                      x={center}
                      y={CHART_BOTTOM + 22}
                      textAnchor="middle"
                      fill="var(--muted-foreground)"
                      fontSize="12"
                    >
                      {monthLabel(month, true)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <ul aria-hidden="true" className="divide-y divide-border md:hidden">
            {months.map(({ month, incomePaise, expensePaise, netPaise }) => {
              const netLabel = netPaise === 0
                ? formatPaise(0)
                : `${netPaise > 0 ? '+' : '−'}${formatPaise(Math.abs(netPaise))}`;

              return (
                <li key={month} className="py-3 first:pt-0 last:pb-0">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-medium">{monthLabel(month, true)}</h3>
                    <span className="text-xs tabular-nums text-muted-foreground">Net {netLabel}</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <MonthlyBar label="Income" value={incomePaise} maxValue={maxValue} tone="success" />
                    <MonthlyBar label="Spending" value={expensePaise} maxValue={maxValue} tone="danger" />
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="sr-only">
            <table className="w-px table-fixed">
              <caption>Monthly income and spending values for the last six months</caption>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">Income</th>
                  <th scope="col">Spending</th>
                  <th scope="col">Net</th>
                </tr>
              </thead>
              <tbody>
                {months.map(({ month, incomePaise, expensePaise, netPaise }) => (
                  <tr key={month}>
                    <th scope="row">{monthLabel(month, true)}</th>
                    <td>{formatPaise(incomePaise)}</td>
                    <td>{formatPaise(expensePaise)}</td>
                    <td>{formatPaise(netPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
