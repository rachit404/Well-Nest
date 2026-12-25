import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { requireUser } from '@/lib/auth/session';
import { parseTransactionFilters } from '@/features/finance/lib/filters';
import { AccountsPanel } from '@/features/finance/components/AccountsPanel';
import { FinanceFilters } from '@/features/finance/components/FinanceFilters';
import { GoalsPanel } from '@/features/finance/components/GoalsPanel';
import { MonthSummary } from '@/features/finance/components/MonthSummary';
import { TransactionDialog } from '@/features/finance/components/TransactionDialog';
import { TransactionImport } from '@/features/finance/components/TransactionImport';
import { ExpenseCategories } from '@/features/finance/components/ExpenseCategories';
import { BalanceReconciliation } from '@/features/finance/components/BalanceReconciliation';
import { MonthlyCashFlowChart } from '@/features/finance/components/MonthlyCashFlowChart';
import { TransactionTable } from '@/features/finance/components/TransactionTable';
import {
  getExpenseCategoryTotals,
  getMonthSummary,
  getRecentMonthSummaries,
  listAccounts,
  listGoals,
  listTransactionImports,
  listTransactions,
  getPreviousMonthSummary,
} from '@/features/finance/services/finance.service';
import { formatMonthLabel, todayInTimeZone } from '@/lib/time/zoned-date';
import { getDisplayPreferences } from '@/lib/preferences/display';

export const metadata: Metadata = {
  title: 'Finances',
};

type FinancesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function FinancesPage({ searchParams }: FinancesPageProps) {
  const user = await requireUser();
  const { mode } = await getDisplayPreferences();
  const today = todayInTimeZone(user.timezone);
  const filters = parseTransactionFilters(await searchParams, today);

  const [
    accounts,
    transactions,
    summary,
    previousSummary,
    expenseCategories,
    monthlyCashFlow,
    importHistory,
    goals,
  ] = await Promise.all([
    listAccounts(user.id),
    listTransactions(user.id, filters),
    getMonthSummary(user.id, filters.month),
    getPreviousMonthSummary(user.id, filters.month),
    getExpenseCategoryTotals(user.id, filters.month),
    mode === 'advanced' ? getRecentMonthSummaries(user.id, filters.month) : Promise.resolve([]),
    listTransactionImports(user.id),
    listGoals(user.id),
  ]);
  const accountOptions = accounts.map(({ id, name }) => ({ id, name }));
  const visibleTransactions = mode === 'standard' ? transactions.slice(0, 5) : transactions;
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
        startDate={filters.startDate}
        endDate={filters.endDate}
        type={filters.type}
        accountId={filters.accountId}
        category={filters.category}
        query={filters.query}
        sort={filters.sort}
        accounts={accountOptions}
        advanced={mode === 'advanced'}
      />

      <MonthSummary
        monthLabel={formatMonthLabel(filters.month)}
        incomePaise={summary.incomePaise}
        expensePaise={summary.expensePaise}
        netPaise={summary.netPaise}
        totalBalancePaise={totalBalancePaise}
        previousIncomePaise={previousSummary.incomePaise}
        previousExpensePaise={previousSummary.expensePaise}
      />

      {mode === 'advanced' ? <MonthlyCashFlowChart months={monthlyCashFlow} /> : null}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="transactions-heading" className="flex min-w-0 flex-col gap-4">
          <h2 id="transactions-heading" className="text-lg font-semibold tracking-tight">
            Transactions
          </h2>
          <TransactionTable transactions={visibleTransactions} accounts={accountOptions} today={today} />
        </section>

        <div className="flex min-w-0 flex-col gap-10">
          {mode === 'advanced' ? <ExpenseCategories categories={expenseCategories} /> : null}
          <AccountsPanel accounts={accounts} compact={mode === 'standard'} />
          <GoalsPanel goals={goals} timezone={user.timezone} />
        </div>
      </div>

      {mode === 'advanced' ? (
        <>
          <TransactionImport history={importHistory} />
          <BalanceReconciliation accounts={accountOptions} />
        </>
      ) : null}
    </div>
  );
}
