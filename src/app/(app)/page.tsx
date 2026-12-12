import { ArrowUpRight, ListChecks, Shirt, TriangleAlert, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SummaryMetric } from '@/components/ui/summary-metric';
import { listAccounts, listGoals } from '@/features/finance/services/finance.service';
import { listItems } from '@/features/wardrobe/services/wardrobe.service';
import { getTaskCounts } from '@/features/tasks/services/task.service';
import { requireUser } from '@/lib/auth/session';
import { formatIsoDate, todayInTimeZone } from '@/lib/time/zoned-date';
import { cx } from '@/lib/utils/cx';

export const metadata: Metadata = {
  title: 'Dashboard',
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
] as const;

export default async function DashboardPage() {
  const user = await requireUser();
  const today = todayInTimeZone(user.timezone);
  const taskCounts = getTaskCounts(user.id, today);
  const accountCount = listAccounts(user.id).length;
  const goalCount = listGoals(user.id).length;
  const itemCount = listItems(user.id, 'all').length;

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
        <SummaryMetric label="Wardrobe items" value={String(itemCount)} tone="violet" icon={Shirt} />
      </section>

      <nav aria-label="Modules" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
    </div>
  );
}
