export const TASK_STATUSES = [
  'not-started',
  'in-progress',
  'on-hold',
  'delayed',
  'completed',
  'cancelled',
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Statuses a person can choose. Delayed is set by the system when a deadline passes. */
export const MANUAL_TASK_STATUSES = ['not-started', 'in-progress', 'on-hold', 'completed', 'cancelled'] as const;
export type ManualTaskStatus = (typeof MANUAL_TASK_STATUSES)[number];

/** Open statuses that become Delayed once their deadline passes. */
export type ActiveTaskStatus = Exclude<ManualTaskStatus, 'completed' | 'cancelled'>;

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  'on-hold': 'On hold',
  delayed: 'Delayed',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export type TaskRecord = {
  id: string;
  userId: string;
  name: string;
  summary: string;
  description: string;
  notes: string;
  /** YYYY-MM-DD in the user's timezone, or null when there is no deadline. */
  deadline: string | null;
  status: TaskStatus;
  /** Whether the current status was chosen by the person or applied by the deadline rules. */
  statusSource: 'user' | 'system';
  statusBeforeDelay: ActiveTaskStatus | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
