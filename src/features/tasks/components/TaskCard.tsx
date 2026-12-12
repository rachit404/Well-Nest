import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { deleteTaskAction } from '@/features/tasks/actions';
import { TaskCompletionButton } from '@/features/tasks/components/TaskCompletionButton';
import { TaskDialog } from '@/features/tasks/components/TaskDialog';
import { TASK_STATUS_LABELS, type TaskRecord, type TaskStatus } from '@/features/tasks/types/task.types';
import { formatIsoDate } from '@/lib/time/zoned-date';

const STATUS_TONES: Partial<Record<TaskStatus, StatusTone>> = {
  delayed: 'danger',
  completed: 'accent',
};

type TaskCardProps = {
  task: TaskRecord;
  today: string;
};

export function TaskCard({ task, today }: TaskCardProps) {
  const isCompleted = task.status === 'completed';
  const isOverdue = task.deadline !== null && task.deadline < today && !isCompleted;

  return (
    <li className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={isCompleted ? 'font-medium text-muted-foreground line-through' : 'font-medium'}>
              {task.name}
            </h3>
            <StatusBadge tone={STATUS_TONES[task.status] ?? 'neutral'}>{TASK_STATUS_LABELS[task.status]}</StatusBadge>
          </div>
          {task.summary ? <p className="text-muted-foreground">{task.summary}</p> : null}
          <p className="text-sm text-muted-foreground">
            {task.deadline
              ? `${isOverdue ? 'Was due' : 'Due'} ${formatIsoDate(task.deadline)}`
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

      <div className="flex justify-end gap-2">
        <TaskDialog task={task} triggerLabel="Edit" triggerVariant="ghost" />
        <DeleteRecordButton id={task.id} recordLabel={task.name} deleteAction={deleteTaskAction} />
      </div>
    </li>
  );
}
