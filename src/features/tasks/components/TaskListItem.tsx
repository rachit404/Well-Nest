import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { StatusBadge } from '@/components/ui/status-badge';
import { deleteTaskAction } from '@/features/tasks/actions';
import { TaskCompletionButton } from '@/features/tasks/components/TaskCompletionButton';
import { TaskDialog } from '@/features/tasks/components/TaskDialog';
import { TASK_STATUS_LABELS, type TaskRecord, type TaskStatus } from '@/features/tasks/types/task.types';
import { formatDateTime, formatIsoDate } from '@/lib/time/zoned-date';
import { cx } from '@/lib/utils/cx';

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
  today: string;
  timezone: string;
};

export function TaskListItem({ task, today, timezone }: TaskListItemProps) {
  const isCompleted = task.status === 'completed';
  const isClosed = isCompleted || task.status === 'cancelled';
  const isOverdue = task.deadline !== null && task.deadline < today && !isClosed;
  const isDueToday = task.deadline !== null && task.deadline === today && !isClosed;

  return (
    <li
      className={cx(
        'grid gap-3 border-b border-border py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center',
        isOverdue && '-mx-4 border-l-2 border-l-danger bg-danger-soft/20 px-4',
        !isOverdue && isDueToday && '-mx-4 border-l-2 border-l-warning bg-warning-soft/15 px-4',
      )}
    >
      <div className="min-w-0">
        <h3 className={cx('truncate font-medium', isCompleted && 'text-muted-foreground line-through')}>{task.name}</h3>
        <p className="truncate text-sm text-muted-foreground">
          {task.summary || 'No summary'} · Added {formatDateTime(task.createdAt, timezone)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <StatusBadge tone={STATUS_TONES[task.status]}>{TASK_STATUS_LABELS[task.status]}</StatusBadge>
        {isOverdue && task.status !== 'delayed' ? (
          <StatusBadge tone="danger">Overdue</StatusBadge>
        ) : isDueToday ? (
          <StatusBadge tone="warning">Due today</StatusBadge>
        ) : null}
        <span
          className={cx(
            'text-sm tabular-nums',
            isOverdue ? 'font-medium text-danger' : isDueToday ? 'font-medium text-warning' : 'text-muted-foreground',
          )}
        >
          {task.deadline ? formatIsoDate(task.deadline) : 'No deadline'}
        </span>
      </div>
      <div className="flex justify-end gap-2">
        <TaskCompletionButton taskId={task.id} taskName={task.name} isCompleted={isCompleted} />
        <TaskDialog task={task} triggerLabel="Edit" triggerVariant="ghost" />
        <DeleteRecordButton id={task.id} recordLabel={task.name} deleteAction={deleteTaskAction} />
      </div>
    </li>
  );
}
