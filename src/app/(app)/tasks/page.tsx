import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { buttonClassName } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SummaryMetric } from '@/components/ui/summary-metric';
import { requireUser } from '@/lib/auth/session';
import { todayInTimeZone } from '@/lib/time/zoned-date';
import { TaskBulkWorkspace } from '@/features/tasks/components/TaskBulkWorkspace';
import { TaskCard } from '@/features/tasks/components/TaskCard';
import { TaskListItem } from '@/features/tasks/components/TaskListItem';
import { TaskDialog } from '@/features/tasks/components/TaskDialog';
import { TaskFilters } from '@/features/tasks/components/TaskFilters';
import { TaskViewSwitcher } from '@/features/tasks/components/TaskViewSwitcher';
import { parseTaskFilter } from '@/features/tasks/lib/filters';
import { getTaskCounts, listTasks } from '@/features/tasks/services/task.service';
import { getDisplayPreferences } from '@/lib/preferences/display';

export const metadata: Metadata = {
  title: 'Tasks',
};

type TasksPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function TasksPage({ searchParams }: TasksPageProps) {
  const user = await requireUser();
  const today = todayInTimeZone(user.timezone);
  const params = await searchParams;
  const filter = parseTaskFilter(params);
  const { mode, taskView } = await getDisplayPreferences();
  const requestedView = Array.isArray(params.view) ? params.view[0] : params.view;
  const view =
    requestedView === 'list'
      ? 'list'
      : requestedView === 'cards'
        ? 'cards'
        : taskView ?? (mode === 'standard' ? 'list' : 'cards');

  const [counts, tasks] = await Promise.all([
    getTaskCounts(user.id, today),
    listTasks(user.id, filter, today),
  ]);
  const hasFilters =
    filter.status !== 'open' || filter.query !== '' || filter.deadline !== 'all' || filter.sort !== 'deadline-asc';
  const viewParams = new URLSearchParams();
  viewParams.set('status', filter.status);
  if (filter.query) viewParams.set('q', filter.query);
  if (filter.deadline !== 'all') viewParams.set('deadline', filter.deadline);
  if (filter.sort !== 'deadline-asc') viewParams.set('sort', filter.sort);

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

      <TaskFilters filter={filter} view={view} advanced={mode === 'advanced'} />

      <TaskViewSwitcher view={view} baseQuery={viewParams.toString()} />

      {tasks.length === 0 ? (
        <EmptyState
          title="No tasks here"
          description={hasFilters ? 'No tasks match your current filters.' : 'Add a one-time task to get started.'}
          action={
            <div className="flex flex-wrap gap-2">
              <TaskDialog triggerLabel="Add task" triggerVariant="primary" />
              {hasFilters ? (
                <Link href="/tasks" className={buttonClassName({ variant: 'secondary' })}>
                  Reset filters
                </Link>
              ) : null}
            </div>
          }
        />
      ) : (
        <TaskBulkWorkspace
          view={view}
          items={tasks.map((task) => ({
            id: task.id,
            name: task.name,
            completed: task.status === 'completed',
            node:
              view === 'list' ? (
                <TaskListItem task={task} today={today} timezone={user.timezone} />
              ) : (
                <TaskCard task={task} today={today} timezone={user.timezone} />
              ),
          }))}
        />
      )}
    </div>
  );
}
