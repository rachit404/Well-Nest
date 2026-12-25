import { ArrowUpRight, Clock, Landmark, ListChecks, Shirt, Sparkles, TriangleAlert, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { StatusBadge } from '@/components/ui/status-badge';
import { SummaryMetric } from '@/components/ui/summary-metric';
import { buildRecentActivity, type RecentActivityItem } from '@/features/dashboard/lib/recent-activity';
import {
  getMonthSummary,
  getRecentMonthSummaries,
  listAccounts,
  listGoals,
  listRecentTransactions,
} from '@/features/finance/services/finance.service';
import { MonthlyCashFlowChart } from '@/features/finance/components/MonthlyCashFlowChart';
import { formatPaise } from '@/lib/money/inr';
import { listItems, listOutfits } from '@/features/wardrobe/services/wardrobe.service';
import { EMPTY_ITEM_FILTER } from '@/features/wardrobe/lib/filters';
import { getTaskCounts, listTasks } from '@/features/tasks/services/task.service';
import { requireUser } from '@/lib/auth/session';
import { formatDateTime, formatIsoDate, monthKey, todayInTimeZone } from '@/lib/time/zoned-date';
import { cx } from '@/lib/utils/cx';
import { getDisplayPreferences } from '@/lib/preferences/display';

export const metadata: Metadata = {
  title: 'Dashboard',
};

const ACTIVITY_STYLES: Record<RecentActivityItem['kind'], { icon: typeof Wallet; tileClass: string }> = {
  transaction: { icon: Wallet, tileClass: 'bg-success-soft text-success' },
  task: { icon: ListChecks, tileClass: 'bg-warning-soft text-warning' },
  wardrobe: { icon: Shirt, tileClass: 'bg-violet-soft text-violet' },
  outfit: { icon: Sparkles, tileClass: 'bg-info-soft text-info' },
};

const MODULE_LINKS = [
  {
    href: '/finances',
    title: 'Finances',
    description: 'Accounts, transactions and savings goals.',
    icon: Wallet,
    tileClass: 'bg-success-soft text-success',
    hoverClass: 'hover:border-success',
  },
  {
    href: '/tasks',
    title: 'Tasks',
    description: 'One-time tasks with deadlines.',
    icon: ListChecks,
    tileClass: 'bg-warning-soft text-warning',
    hoverClass: 'hover:border-warning',
  },
  {
    href: '/wardrobe',
    title: 'Wardrobe',
    description: 'Clothing photos, filters and outfits.',
    icon: Shirt,
    tileClass: 'bg-violet-soft text-violet',
    hoverClass: 'hover:border-violet',
  },
  {
    href: '/pb',
    title: 'PassBook',
    description: 'Imported bank statements.',
    icon: Landmark,
    tileClass: 'bg-info-soft text-info',
    hoverClass: 'hover:border-info',
  },
] as const;

export default async function DashboardPage() {
  const user = await requireUser();
  const { mode } = await getDisplayPreferences();
  const today = todayInTimeZone(user.timezone);
  const [taskCounts, accounts, goals, monthSummary, monthlyCashFlow, recentTransactions, allTasks, allItems, allOutfits] =
    await Promise.all([
      getTaskCounts(user.id, today),
      listAccounts(user.id),
      listGoals(user.id),
      getMonthSummary(user.id, monthKey(today)),
      mode === 'standard' ? getRecentMonthSummaries(user.id, monthKey(today)) : Promise.resolve([]),
      listRecentTransactions(user.id, 6),
      listTasks(user.id, { status: 'all', query: '', deadline: 'all', sort: 'deadline-asc' }, today),
      listItems(user.id, EMPTY_ITEM_FILTER),
      listOutfits(user.id),
    ]);
  const accountCount = accounts.length;
  const openDatedTasks = allTasks.filter(
    (task) => task.status !== 'completed' && task.status !== 'cancelled' && task.deadline !== null,
  );
  const overdueTasks = openDatedTasks.filter((task) => task.deadline !== null && task.deadline < today).slice(0, 5);
  const upcomingTasks = openDatedTasks.filter((task) => task.deadline !== null && task.deadline >= today).slice(0, 5);
  const recentActivity = buildRecentActivity({
    transactions: recentTransactions,
    tasks: allTasks,
    items: allItems,
    outfits: allOutfits,
    limit: 6,
  });
  const goalCount = goals.length;
  const itemCount = allItems.length;

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="dashboard-title" className="animate-rise flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 id="dashboard-title" className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Hello, {user.username}
          </h1>
          <p className="text-muted-foreground">Your money, tasks and wardrobe at a glance.</p>
        </div>
        <p className="text-sm text-muted-foreground">
          <time dateTime={today}>{formatIsoDate(today)}</time>
        </p>
      </section>

      <section
        aria-label="Overview"
        className="animate-rise grid gap-6 rounded-xl border border-border bg-surface p-6 sm:grid-cols-2 lg:grid-cols-4"
        style={{ animationDelay: '80ms' }}
      >
        <SummaryMetric label="Open tasks" value={String(taskCounts.open)} tone="accent" icon={ListChecks} />
        <SummaryMetric
          label="Delayed tasks"
          value={String(taskCounts.delayed)}
          tone={taskCounts.delayed > 0 ? 'danger' : 'default'}
          icon={TriangleAlert}
        />
        <SummaryMetric
          label="Accounts"
          value={String(accountCount)}
          detail={`${goalCount} savings goals`}
          tone="info"
          icon={Wallet}
        />
        <SummaryMetric label="Wardrobe items" value={String(itemCount)} detail={`${allOutfits.length} saved outfits`} tone="violet" icon={Shirt} />
      </section>

      <nav aria-label="Modules" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {MODULE_LINKS.map((module, index) => {
          const Icon = module.icon;

          return (
            <Link
              key={module.href}
              href={module.href}
              className={cx(
                'animate-rise group flex flex-col gap-4 rounded-xl border border-border bg-surface p-5',
                'transition-[transform,border-color,box-shadow] duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-md',
                module.hoverClass,
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              )}
              style={{ animationDelay: `${160 + index * 80}ms` }}
            >
              <span className="flex items-center justify-between">
                <span className={cx('flex size-10 items-center justify-center rounded-lg', module.tileClass)}>
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 text-muted-foreground transition-transform duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
                />
              </span>
              <span className="flex flex-col gap-1">
                <span className="font-medium">{module.title}</span>
                <span className="text-sm text-muted-foreground">{module.description}</span>
              </span>
            </Link>
          );
        })}
      </nav>

      <section aria-label="Financial snapshot" className="grid gap-6 rounded-xl border border-border bg-surface p-6 sm:grid-cols-3">
        <SummaryMetric label="Income this month" value={formatPaise(monthSummary.incomePaise)} tone="success" icon={Wallet} />
        <SummaryMetric label="Expenses this month" value={formatPaise(monthSummary.expensePaise)} tone="danger" icon={Wallet} />
        <SummaryMetric
          label="Net this month"
          value={formatPaise(monthSummary.netPaise)}
          tone={monthSummary.netPaise < 0 ? 'danger' : 'success'}
          icon={Wallet}
        />
      </section>

      {mode === 'standard' ? <MonthlyCashFlowChart months={monthlyCashFlow} /> : null}

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="dashboard-overdue" className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="dashboard-overdue" className="text-lg font-semibold">Overdue</h2>
              <Link href="/tasks?status=open&deadline=overdue" className="text-sm font-medium text-accent hover:underline">View overdue</Link>
            </div>
            {overdueTasks.length === 0 ? (
              <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground">Nothing is past its deadline.</p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-danger/50 bg-surface px-4 shadow-[0_2px_10px_-2px_color-mix(in_srgb,var(--danger)_16%,transparent)]">
                {overdueTasks.map((task) => (
                  <li key={task.id} className="flex items-start justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <Link
                        href={`/tasks?status=open&q=${encodeURIComponent(task.name)}`}
                        className="block truncate font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        {task.name}
                      </Link>
                      {task.summary ? <p className="truncate text-sm text-muted-foreground">{task.summary}</p> : null}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusBadge tone="danger">Overdue</StatusBadge>
                      <time dateTime={task.deadline ?? undefined} className="text-xs font-medium text-danger tabular-nums">
                        {task.deadline ? formatIsoDate(task.deadline) : ''}
                      </time>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="dashboard-upcoming" className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="dashboard-upcoming" className="text-lg font-semibold">Upcoming</h2>
              <Link href="/tasks?status=open" className="text-sm font-medium text-accent hover:underline">View tasks</Link>
            </div>
            {upcomingTasks.length === 0 ? (
              <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground">No deadlines today or later. Add a task when something needs a date.</p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border bg-surface px-4">
                {upcomingTasks.map((task) => (
                  <li key={task.id} className="flex items-start justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <Link
                        href={`/tasks?status=open&q=${encodeURIComponent(task.name)}`}
                        className="truncate font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        {task.name}
                      </Link>
                      <p className="text-sm text-muted-foreground">{task.summary || 'No summary'}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {task.deadline === today ? <StatusBadge tone="warning">Due today</StatusBadge> : null}
                      <time dateTime={task.deadline ?? undefined} className={cx('text-sm tabular-nums', task.deadline === today ? 'font-medium text-warning' : 'text-muted-foreground')}>
                        {task.deadline ? formatIsoDate(task.deadline) : ''}
                      </time>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section aria-labelledby="dashboard-recent-transactions" className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="dashboard-recent-transactions" className="text-lg font-semibold">Recent transactions</h2>
            <Link href="/finances" className="text-sm font-medium text-accent hover:underline">View finances</Link>
          </div>
          {recentTransactions.length === 0 ? (
            <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground">Your recent transactions will appear here.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface px-4">
              {recentTransactions.slice(0, 5).map((transaction) => (
                <li key={transaction.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{transaction.description || transaction.category}</p>
                    <p className="text-sm text-muted-foreground">{formatIsoDate(transaction.occurredOn)} · {transaction.category}</p>
                  </div>
                  <span className={cx(
                    'shrink-0 font-medium tabular-nums',
                    transaction.type === 'income' ? 'text-success' : transaction.type === 'expense' ? 'text-danger' : 'text-info',
                  )}>
                    {transaction.type === 'income' ? '+' : transaction.type === 'expense' ? '−' : ''}
                    {formatPaise(transaction.amountPaise)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="dashboard-goals" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="dashboard-goals" className="text-lg font-semibold">Savings goals</h2>
          <Link href="/finances" className="text-sm font-medium text-accent hover:underline">Manage goals</Link>
        </div>
        {goals.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground">No savings goals yet. Add one from Finances when you want a target to track.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {goals.slice(0, 3).map((goal) => {
              const percentage = goal.targetPaise > 0 ? Math.min(100, Math.round((goal.allocatedPaise / goal.targetPaise) * 100)) : 0;
              return (
                <li key={goal.id} className="rounded-lg border border-border bg-surface p-4">
                  <div className="flex justify-between gap-3">
                    <p className="font-medium">{goal.name}</p>
                    <span className="text-sm text-muted-foreground">{percentage}%</span>
                  </div>
                  <div role="img" aria-label={`${goal.name}: ${percentage}% saved`} className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${percentage}%` }} />
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {formatPaise(goal.allocatedPaise)} of {formatPaise(goal.targetPaise)}
                    {mode === 'advanced' && goal.targetDate ? ` · target ${formatIsoDate(goal.targetDate)}` : ''}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="dashboard-activity" className="flex flex-col gap-4">
        <h2 id="dashboard-activity" className="flex items-center gap-2 text-lg font-semibold">
          <Clock aria-hidden="true" className="size-4 text-muted-foreground" />
          Recent activity
        </h2>
        {recentActivity.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground">Transactions, tasks and wardrobe changes show up here.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface px-4">
            {recentActivity.map((entry) => {
              const style = ACTIVITY_STYLES[entry.kind];
              const Icon = style.icon;
              return (
                <li key={entry.id} className="flex items-center gap-3 py-3">
                  <span aria-hidden="true" className={cx('flex size-8 shrink-0 items-center justify-center rounded-lg', style.tileClass)}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={entry.href} className="block truncate font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                      {entry.title}
                    </Link>
                    <p className="truncate text-sm text-muted-foreground">{entry.detail}</p>
                  </div>
                  <time dateTime={entry.at.toISOString()} className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {formatDateTime(entry.at, user.timezone)}
                  </time>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label="Quick actions" className="flex flex-wrap gap-3">
        <Link href="/finances" className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-foreground hover:opacity-90">Add a transaction</Link>
        <Link href="/tasks" className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 text-sm font-medium hover:bg-muted">Add a task</Link>
        <Link href="/wardrobe" className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 text-sm font-medium hover:bg-muted">Add wardrobe item</Link>
        <Link href="/wardrobe#outfits" className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 text-sm font-medium hover:bg-muted">Add an outfit</Link>
        <Link href="/pb" className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 text-sm font-medium hover:bg-muted">Open PassBook</Link>
      </section>
    </div>
  );
}
