import { Ban, CalendarClock, CircleCheck, Clock, Pause, Play, TriangleAlert, type LucideIcon } from 'lucide-react';
import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { deleteTaskAction } from '@/features/tasks/actions';
import { TaskCompletionButton } from '@/features/tasks/components/TaskCompletionButton';
import { TaskDialog } from '@/features/tasks/components/TaskDialog';
import { TASK_STATUS_LABELS, type TaskRecord, type TaskStatus } from '@/features/tasks/types/task.types';
import { formatDateTime, formatIsoDate } from '@/lib/time/zoned-date';
import { cx } from '@/lib/utils/cx';

const STATUS_TONES: Record<TaskStatus, StatusTone> = {
  'not-started': 'neutral',
  'in-progress': 'info',
  'on-hold': 'warning',
  delayed: 'danger',
  completed: 'success',
  cancelled: 'neutral',
};

const STATUS_ICONS: Record<TaskStatus, LucideIcon> = {
  'not-started': Clock,
  'in-progress': Play,
  'on-hold': Pause,
  delayed: TriangleAlert,
  completed: CircleCheck,
  cancelled: Ban,
};

type TaskCardProps = {
  task: TaskRecord;
  today: string;
  timezone: string;
};

export function TaskCard({ task, today, timezone }: TaskCardProps) {
  const isCompleted = task.status === 'completed';
  const isClosed = isCompleted || task.status === 'cancelled';
  const isOverdue = task.deadline !== null && task.deadline < today && !isClosed;
  const isDueToday = task.deadline !== null && task.deadline === today && !isClosed;

  return (
    <li
      className={cx(
        'flex flex-col gap-4 rounded-xl border bg-surface p-5 transition-colors duration-200',
        isOverdue
          ? 'border-danger/50 shadow-[0_2px_10px_-2px_color-mix(in_srgb,var(--danger)_18%,transparent)] hover:border-danger/70'
          : isDueToday
            ? 'border-warning/45 hover:border-warning/70'
            : 'border-border hover:border-accent/40',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={cx('font-medium', isCompleted && 'text-muted-foreground line-through')}>{task.name}</h3>
            <StatusBadge tone={STATUS_TONES[task.status]} icon={STATUS_ICONS[task.status]}>
              {TASK_STATUS_LABELS[task.status]}
            </StatusBadge>
            {isOverdue && task.status !== 'delayed' ? (
              <StatusBadge tone="danger" icon={TriangleAlert}>
                Overdue
              </StatusBadge>
            ) : isDueToday ? (
              <StatusBadge tone="warning" icon={CalendarClock}>
                Due today
              </StatusBadge>
            ) : null}
          </div>
          {task.summary ? <p className="text-muted-foreground">{task.summary}</p> : null}
          <p
            className={cx(
              'flex items-center gap-1.5 text-sm',
              isOverdue ? 'font-medium text-danger' : isDueToday ? 'font-medium text-warning' : 'text-muted-foreground',
            )}
          >
            {isOverdue ? (
              <TriangleAlert aria-hidden="true" className="size-4" />
            ) : (
              <CalendarClock aria-hidden="true" className="size-4" />
            )}
            {task.deadline
              ? isOverdue
                ? `Was due ${formatIsoDate(task.deadline)}`
                : isDueToday
                  ? `Due today · ${formatIsoDate(task.deadline)}`
                  : `Due ${formatIsoDate(task.deadline)}`
              : 'No deadline'}
          </p>
        </div>
        <TaskCompletionButton taskId={task.id} taskName={task.name} isCompleted={isCompleted} />
      </div>

      {task.description || task.notes ? (
        <div className="flex flex-col gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
          {task.description ? <p className="whitespace-pre-line">{task.description}</p> : null}
          {task.notes ? <p className="whitespace-pre-line">Notes: {task.notes}</p> : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <p className="text-xs text-muted-foreground">Added {formatDateTime(task.createdAt, timezone)}</p>
        <div className="flex justify-end gap-2">
        <TaskDialog task={task} triggerLabel="Edit" triggerVariant="ghost" />
        <DeleteRecordButton id={task.id} recordLabel={task.name} deleteAction={deleteTaskAction} />
        </div>
      </div>
    </li>
  );
}
