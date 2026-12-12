import type { TaskFormValues } from '@/features/tasks/schemas/task.schema';
import {
  MANUAL_TASK_STATUSES,
  type ManualTaskStatus,
  type TaskRecord,
} from '@/features/tasks/types/task.types';

function isManualStatus(status: string): status is ManualTaskStatus {
  return (MANUAL_TASK_STATUSES as readonly string[]).includes(status);
}

/** A delayed task is edited as the status it had before its deadline passed. */
function manualStatusFor(task: TaskRecord): ManualTaskStatus {
  if (task.statusBeforeDelay) return task.statusBeforeDelay;
  return isManualStatus(task.status) ? task.status : 'not-started';
}

export function emptyTaskFormValues(): TaskFormValues {
  return {
    name: '',
    summary: '',
    description: '',
    notes: '',
    deadline: '',
    status: 'not-started',
  };
}

export function toTaskFormValues(task: TaskRecord): TaskFormValues {
  return {
    name: task.name,
    summary: task.summary,
    description: task.description,
    notes: task.notes,
    deadline: task.deadline ?? '',
    status: manualStatusFor(task),
  };
}
