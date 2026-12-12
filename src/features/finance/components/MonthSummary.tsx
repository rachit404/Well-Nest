import { Scale, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { SummaryMetric } from '@/components/ui/summary-metric';
import { formatPaise } from '@/lib/money/inr';

type MonthSummaryProps = {
  monthLabel: string;
  incomePaise: number;
  expensePaise: number;
  netPaise: number;
  totalBalancePaise: number;
};

export function MonthSummary({
  monthLabel,
  incomePaise,
  expensePaise,
  netPaise,
  totalBalancePaise,
}: MonthSummaryProps) {
  return (
    <section aria-labelledby="summary-heading" className="flex flex-col gap-4">
      <h2 id="summary-heading" className="text-lg font-semibold tracking-tight">
        {monthLabel}
      </h2>
      <div className="grid gap-6 rounded-xl border border-border bg-surface p-6 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryMetric label="Income" value={formatPaise(incomePaise)} tone="success" icon={TrendingUp} />
        <SummaryMetric label="Spending" value={formatPaise(expensePaise)} tone="danger" icon={TrendingDown} />
        <SummaryMetric
          label="Net for the month"
          value={formatPaise(netPaise)}
          tone={netPaise < 0 ? 'danger' : 'success'}
          icon={Scale}
        />
        <SummaryMetric label="Total balance" value={formatPaise(totalBalancePaise)} tone="info" icon={Wallet} />
      </div>
    </section>
  );
}
