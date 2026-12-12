import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { SummaryMetric } from '@/components/ui/summary-metric';
import { listAccounts, listGoals } from '@/features/finance/services/finance.service';
import { listItems } from '@/features/wardrobe/services/wardrobe.service';
import { getTaskCounts } from '@/features/tasks/services/task.service';
import { requireUser } from '@/lib/auth/session';
import { todayInTimeZone } from '@/lib/time/zoned-date';

export const metadata: Metadata = {
  title: 'Dashboard',
};

const MODULE_LINKS = [
  { href: '/finances', title: 'Finances', description: 'Accounts, transactions and savings goals.' },
  { href: '/tasks', title: 'Tasks', description: 'One-time tasks with deadlines.' },
  { href: '/wardrobe', title: 'Wardrobe', description: 'Clothing photos, filters and outfits.' },
] as const;

export default async function DashboardPage() {
  const user = await requireUser();
  const today = todayInTimeZone(user.timezone);
  const taskCounts = getTaskCounts(user.id, today);
  const accountCount = listAccounts(user.id).length;
  const goalCount = listGoals(user.id).length;
  const itemCount = listItems(user.id, 'all').length;

  return (
    <div className="flex flex-col gap-10">
      <PageHeader title={`Hello, ${user.username}`} description="Your finances, wardrobe and tasks in one place." />

      <section
        aria-label="Overview"
        className="grid gap-6 rounded-lg border border-border bg-surface p-6 sm:grid-cols-2 lg:grid-cols-4"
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
        {MODULE_LINKS.map((module) => (
          <Link
            key={module.href}
            href={module.href}
            className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-5 transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="font-medium">{module.title}</span>
            <span className="text-sm text-muted-foreground">{module.description}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
