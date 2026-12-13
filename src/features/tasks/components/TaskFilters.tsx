import Link from 'next/link';
import { buttonClassName } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { SelectInput } from '@/components/ui/form-controls';
import { TextInput } from '@/components/ui/form-controls';
import { Button } from '@/components/ui/button';
import type { TaskFilters } from '@/features/tasks/lib/filters';
import { TASK_STATUS_LABELS, TASK_STATUSES } from '@/features/tasks/types/task.types';

type TaskFiltersProps = {
  filter: TaskFilters;
  view: 'cards' | 'list';
  advanced: boolean;
};

export function TaskFilters({ filter, view, advanced }: TaskFiltersProps) {
  return (
    <form method="get" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {view === 'list' ? <input type="hidden" name="view" value="list" /> : null}
      <FormField id="task-search" label="Search tasks">
        <TextInput id="task-search" name="q" type="search" defaultValue={filter.query} placeholder="Name, summary or notes" />
      </FormField>
      <FormField id="task-filter" label="Status">
        <SelectInput id="task-filter" name="status" defaultValue={filter.status}>
          <option value="open">Open tasks</option>
          <option value="all">All tasks</option>
          {TASK_STATUSES.map((status) => (
            <option key={status} value={status}>
              {TASK_STATUS_LABELS[status]}
            </option>
          ))}
        </SelectInput>
      </FormField>
      {advanced ? (
        <>
          <FormField id="task-deadline-filter" label="Deadline">
            <SelectInput id="task-deadline-filter" name="deadline" defaultValue={filter.deadline}>
              <option value="all">Any deadline</option>
              <option value="today">Due today</option>
              <option value="upcoming">Upcoming</option>
              <option value="overdue">Overdue</option>
              <option value="none">No deadline</option>
            </SelectInput>
          </FormField>
          <FormField id="task-sort" label="Sort by">
            <SelectInput id="task-sort" name="sort" defaultValue={filter.sort}>
              <option value="deadline-asc">Nearest deadline</option>
              <option value="deadline-desc">Latest deadline</option>
              <option value="name-asc">Name</option>
            </SelectInput>
          </FormField>
        </>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" variant="secondary">
          Apply
        </Button>
        <Link href="/tasks" className={buttonClassName({ variant: 'ghost' })}>
          Reset
        </Link>
      </div>
    </form>
  );
}
