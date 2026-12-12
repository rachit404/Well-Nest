import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { requireUser } from '@/lib/auth/session';
import { parseTransactionFilters } from '@/features/finance/lib/filters';
import { AccountsPanel } from '@/features/finance/components/AccountsPanel';
import { FinanceFilters } from '@/features/finance/components/FinanceFilters';
import { GoalsPanel } from '@/features/finance/components/GoalsPanel';
import { MonthSummary } from '@/features/finance/components/MonthSummary';
import { TransactionDialog } from '@/features/finance/components/TransactionDialog';
import { TransactionTable } from '@/features/finance/components/TransactionTable';
import {
  getMonthSummary,
  listAccounts,
  listGoals,
  listTransactions,
} from '@/features/finance/services/finance.service';
import { formatMonthLabel, todayInTimeZone } from '@/lib/time/zoned-date';

export const metadata: Metadata = {
  title: 'Finances',
};

type FinancesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function FinancesPage({ searchParams }: FinancesPageProps) {
  const user = await requireUser();
  const today = todayInTimeZone(user.timezone);
  const filters = parseTransactionFilters(await searchParams, today);

  const accounts = listAccounts(user.id);
  const accountOptions = accounts.map(({ id, name }) => ({ id, name }));
  const transactions = listTransactions(user.id, filters);
  const summary = getMonthSummary(user.id, filters.month);
  const goals = listGoals(user.id);
  const totalBalancePaise = accounts.reduce((total, account) => total + account.balancePaise, 0);

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Finances"
        description="Accounts, transactions, transfers and savings goals."
        actions={
          <TransactionDialog
            accounts={accountOptions}
            today={today}
            triggerLabel="Add transaction"
            triggerVariant="primary"
          />
        }
      />

      <FinanceFilters
        month={filters.month}
        type={filters.type}
        accountId={filters.accountId}
        accounts={accountOptions}
      />

      <MonthSummary
        monthLabel={formatMonthLabel(filters.month)}
        incomePaise={summary.incomePaise}
        expensePaise={summary.expensePaise}
        netPaise={summary.netPaise}
        totalBalancePaise={totalBalancePaise}
      />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="transactions-heading" className="flex min-w-0 flex-col gap-4">
          <h2 id="transactions-heading" className="text-lg font-semibold tracking-tight">
            Transactions
          </h2>
          <TransactionTable transactions={transactions} accounts={accountOptions} today={today} />
        </section>

        <div className="flex min-w-0 flex-col gap-10">
          <AccountsPanel accounts={accounts} />
          <GoalsPanel goals={goals} />
        </div>
      </div>
    </div>
  );
}
