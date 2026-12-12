import Link from 'next/link';
import { buttonClassName } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { SelectInput } from '@/components/ui/form-controls';
import { Button } from '@/components/ui/button';
import type { TaskFilter } from '@/features/tasks/lib/filters';
import { TASK_STATUS_LABELS, TASK_STATUSES } from '@/features/tasks/types/task.types';

type TaskFiltersProps = {
  filter: TaskFilter;
};

export function TaskFilters({ filter }: TaskFiltersProps) {
  return (
    <form method="get" className="flex flex-col gap-4 sm:flex-row sm:items-end">
      <FormField id="task-filter" label="Show">
        <SelectInput id="task-filter" name="status" defaultValue={filter}>
          <option value="open">Open tasks</option>
          <option value="all">All tasks</option>
          {TASK_STATUSES.map((status) => (
            <option key={status} value={status}>
              {TASK_STATUS_LABELS[status]}
            </option>
          ))}
        </SelectInput>
      </FormField>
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
