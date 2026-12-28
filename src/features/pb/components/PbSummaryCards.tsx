import { ArrowDownLeft, ArrowUpRight, Files, Landmark, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { formatStatementAmount } from '@/features/pb/lib/format';
import type { PbEntryRecord } from '@/features/pb/types/pb.types';

/** Read-only summary tiles for the selected account's statement entries. */
export function PbSummaryCards({ entries }: { entries: PbEntryRecord[] }) {
  const totalDeposits = entries.reduce((total, entry) => total + entry.deposits, 0);
  const totalWithdrawals = entries.reduce((total, entry) => total + entry.withdrawals, 0);
  const netCashFlow = totalDeposits - totalWithdrawals;
  const overlapCount = entries.filter((entry) => entry.isOverlap).length;

  return (
    <>
      <SummaryCard icon={Files} label="Transactions" value={String(entries.length)} />
      <SummaryCard icon={ArrowDownLeft} label="Deposits" value={`₹${formatStatementAmount(totalDeposits)}`} positive valueClass="text-success" />
      <SummaryCard icon={ArrowUpRight} label="Withdrawals" value={`₹${formatStatementAmount(totalWithdrawals)}`} valueClass="text-danger" />
      <SummaryCard icon={Wallet} label="Net cash flow" value={`₹${formatStatementAmount(netCashFlow)}`} positive={netCashFlow >= 0} valueClass={netCashFlow >= 0 ? 'text-success' : 'text-danger'} />
      <SummaryCard icon={Landmark} label="Overlapping entries" value={String(overlapCount)} warning={overlapCount > 0} />
    </>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  positive = false,
  warning = false,
  valueClass = '',
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  positive?: boolean;
  warning?: boolean;
  valueClass?: string;
}) {
  return (
    <div className="flex min-h-28 min-w-0 items-center gap-3 rounded-xl border border-border bg-surface p-3 sm:p-4">
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${warning ? 'bg-warning-soft text-warning' : positive ? 'bg-success-soft text-success' : 'bg-muted text-muted-foreground'}`}>
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
        <p className={`truncate text-sm font-semibold tabular-nums sm:text-base ${valueClass}`}>{value}</p>
      </div>
    </div>
  );
}
