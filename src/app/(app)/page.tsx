import type { Metadata } from 'next';
import Link from 'next/link';
import { SummaryMetric } from '@/components/ui/summary-metric';
import { listAccounts, listGoals } from '@/features/finance/services/finance.service';
import { listItems } from '@/features/wardrobe/services/wardrobe.service';
import { getTaskCounts } from '@/features/tasks/services/task.service';
import { requireUser } from '@/lib/auth/session';
import { todayInTimeZone } from '@/lib/time/zoned-date';
import { cx } from '@/lib/utils/cx';

export const metadata: Metadata = {
  title: 'Dashboard',
};

const MODULE_LINKS = [
  {
    href: '/finances',
    title: 'Finances',
    description: 'Accounts, transactions and savings goals.',
    dotClass: 'bg-accent',
  },
  {
    href: '/tasks',
    title: 'Tasks',
    description: 'One-time tasks with deadlines.',
    dotClass: 'bg-highlight',
  },
  {
    href: '/wardrobe',
    title: 'Wardrobe',
    description: 'Clothing photos, filters and outfits.',
    dotClass: 'bg-foreground',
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
      <section
        aria-labelledby="dashboard-title"
        className="animate-rise relative overflow-hidden rounded-xl border border-border bg-surface p-6 sm:p-8"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-br from-accent-soft via-transparent to-highlight-soft" />
        <div className="relative flex flex-col gap-2">
          <p className="text-sm font-medium text-accent">Welcome back</p>
          <h1 id="dashboard-title" className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Hello, {user.username}
          </h1>
          <p className="max-w-prose text-muted-foreground">Your finances, wardrobe and tasks in one place.</p>
        </div>
      </section>

      <section
        aria-label="Overview"
        className="animate-rise grid gap-6 rounded-xl border border-border bg-surface p-6 sm:grid-cols-2 lg:grid-cols-4"
        style={{ animationDelay: '80ms' }}
      >
        <SummaryMetric label="Open tasks" value={String(taskCounts.open)} />
        <SummaryMetric
          label="Delayed tasks"
          value={String(taskCounts.delayed)}
          tone={taskCounts.delayed > 0 ? 'danger' : 'default'}
        />
        <SummaryMetric label="Accounts" value={String(accountCount)} detail={`${goalCount} savings goals`} />
        <SummaryMetric label="Wardrobe items" value={String(itemCount)} />
      </section>

      <nav aria-label="Modules" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODULE_LINKS.map((module, index) => (
          <Link
            key={module.href}
            href={module.href}
            className={cx(
              'animate-rise group flex flex-col gap-3 rounded-xl border border-border bg-surface p-5',
              'transition-all duration-200 hover:-translate-y-0.5 hover:border-accent hover:shadow-md',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            )}
            style={{ animationDelay: `${160 + index * 80}ms` }}
          >
            <span className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-medium">
                <span aria-hidden="true" className={cx('size-2.5 rounded-full', module.dotClass)} />
                {module.title}
              </span>
              <span aria-hidden="true" className="text-muted-foreground transition-transform duration-200 group-hover:translate-x-1">
                →
              </span>
            </span>
            <span className="text-sm text-muted-foreground">{module.description}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
