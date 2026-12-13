import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { StatusBadge } from '@/components/ui/status-badge';
import { deleteTaskAction } from '@/features/tasks/actions';
import { TaskCompletionButton } from '@/features/tasks/components/TaskCompletionButton';
import { TaskDialog } from '@/features/tasks/components/TaskDialog';
import { TASK_STATUS_LABELS, type TaskRecord, type TaskStatus } from '@/features/tasks/types/task.types';
import { formatDateTime, formatIsoDate } from '@/lib/time/zoned-date';

const STATUS_TONES: Record<TaskStatus, 'neutral' | 'info' | 'warning' | 'danger' | 'success'> = {
  'not-started': 'neutral',
  'in-progress': 'info',
  'on-hold': 'warning',
  delayed: 'danger',
  completed: 'success',
  cancelled: 'neutral',
};

type TaskListItemProps = {
  task: TaskRecord;
  timezone: string;
};

export function TaskListItem({ task, timezone }: TaskListItemProps) {
  return (
    <li className="grid gap-3 border-b border-border py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
      <div className="min-w-0">
        <h3 className="truncate font-medium">{task.name}</h3>
        <p className="truncate text-sm text-muted-foreground">
          {task.summary || 'No summary'} · Added {formatDateTime(task.createdAt, timezone)}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <StatusBadge tone={STATUS_TONES[task.status]}>{TASK_STATUS_LABELS[task.status]}</StatusBadge>
        <span className="text-sm text-muted-foreground">{task.deadline ? formatIsoDate(task.deadline) : 'No deadline'}</span>
      </div>
      <div className="flex justify-end gap-2">
        <TaskCompletionButton taskId={task.id} taskName={task.name} isCompleted={task.status === 'completed'} />
        <TaskDialog task={task} triggerLabel="Edit" triggerVariant="ghost" />
        <DeleteRecordButton id={task.id} recordLabel={task.name} deleteAction={deleteTaskAction} />
      </div>
    </li>
  );
}
