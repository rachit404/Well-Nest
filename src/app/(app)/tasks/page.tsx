import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { SummaryMetric } from '@/components/ui/summary-metric';
import { requireUser } from '@/lib/auth/session';
import { todayInTimeZone } from '@/lib/time/zoned-date';
import { TaskCard } from '@/features/tasks/components/TaskCard';
import { TaskListItem } from '@/features/tasks/components/TaskListItem';
import { TaskBulkActions } from '@/features/tasks/components/TaskBulkActions';
import { TaskDialog } from '@/features/tasks/components/TaskDialog';
import { TaskFilters } from '@/features/tasks/components/TaskFilters';
import { parseTaskFilter } from '@/features/tasks/lib/filters';
import { getTaskCounts, listTasks } from '@/features/tasks/services/task.service';
import Link from 'next/link';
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
  const { mode } = await getDisplayPreferences();
  const requestedView = Array.isArray(params.view) ? params.view[0] : params.view;
  const view = requestedView === 'list' ? 'list' : requestedView === 'cards' ? 'cards' : mode === 'standard' ? 'list' : 'cards';

  const counts = getTaskCounts(user.id, today);
  const tasks = listTasks(user.id, filter, today);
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
      <TaskBulkActions tasks={tasks.map((task) => ({ id: task.id, name: task.name, completed: task.status === 'completed' }))} />

      <nav aria-label="Task layout" className="flex items-center justify-end gap-1">
        <span className="mr-2 text-sm text-muted-foreground">View</span>
        {(['cards', 'list'] as const).map((option) => {
          const nextParams = new URLSearchParams(viewParams);
          if (option === 'list') nextParams.set('view', 'list');
          const query = nextParams.toString();
          const href = `/tasks${query ? `?${query}` : ''}`;
          return (
            <Link
              key={option}
              href={href}
              aria-current={view === option ? 'page' : undefined}
              className={`rounded-md px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                view === option ? 'bg-accent-soft font-medium text-accent' : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              {option === 'cards' ? 'Cards' : 'Compact list'}
            </Link>
          );
        })}
      </nav>

      {tasks.length === 0 ? (
        <EmptyState title="No tasks here" description="Add a task, or change the filter to see other tasks." />
      ) : view === 'list' ? (
        <ul aria-label="Tasks" className="rounded-lg border border-border bg-surface px-4">
          {tasks.map((task) => <TaskListItem key={task.id} task={task} timezone={user.timezone} />)}
        </ul>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Tasks">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} today={today} timezone={user.timezone} />
          ))}
        </ul>
      )}
    </div>
  );
}
