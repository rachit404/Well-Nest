import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { SummaryMetric } from '@/components/ui/summary-metric';
import { requireUser } from '@/lib/auth/session';
import { todayInTimeZone } from '@/lib/time/zoned-date';
import { TaskCard } from '@/features/tasks/components/TaskCard';
import { TaskDialog } from '@/features/tasks/components/TaskDialog';
import { TaskFilters } from '@/features/tasks/components/TaskFilters';
import { parseTaskFilter } from '@/features/tasks/lib/filters';
import { getTaskCounts, listTasks } from '@/features/tasks/services/task.service';

export const metadata: Metadata = {
  title: 'Tasks',
};

type TasksPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function TasksPage({ searchParams }: TasksPageProps) {
  const user = await requireUser();
  const today = todayInTimeZone(user.timezone);
  const filter = parseTaskFilter(await searchParams);

  const counts = getTaskCounts(user.id, today);
  const tasks = listTasks(user.id, filter, today);

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Tasks"
        description="One-time things to get done, with optional deadlines."
        actions={<TaskDialog triggerLabel="Add task" triggerVariant="primary" />}
      />

      <div className="grid gap-6 rounded-lg border border-border bg-surface p-6 sm:grid-cols-3">
        <SummaryMetric label="Open" value={String(counts.open)} />
        <SummaryMetric label="Delayed" value={String(counts.delayed)} tone={counts.delayed > 0 ? 'danger' : 'default'} />
        <SummaryMetric label="Completed" value={String(counts.completed)} />
      </div>

      <TaskFilters filter={filter} />

      {tasks.length === 0 ? (
        <EmptyState title="No tasks here" description="Add a task, or change the filter to see other tasks." />
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Tasks">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} today={today} />
          ))}
        </ul>
      )}
    </div>
  );
}
