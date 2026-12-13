import 'server-only';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { DomainError } from '@/lib/errors/domain-error';
import { getPlaceholderStore } from '@/lib/placeholder/store';
import type { TaskFilters } from '@/features/tasks/lib/filters';
import { taskInputSchema } from '@/features/tasks/schemas/task.schema';
import {
  MANUAL_TASK_STATUSES,
  type ActiveTaskStatus,
  type ManualTaskStatus,
  type TaskRecord,
  type TaskStatus,
} from '@/features/tasks/types/task.types';

const ACTIVE_STATUSES: readonly ActiveTaskStatus[] = ['not-started', 'in-progress', 'on-hold'];
const OPEN_STATUSES: readonly TaskStatus[] = [...ACTIVE_STATUSES, 'delayed'];

function isActiveStatus(status: TaskStatus): status is ActiveTaskStatus {
  return (ACTIVE_STATUSES as readonly TaskStatus[]).includes(status);
}

function isManualStatus(status: string): status is ManualTaskStatus {
  return (MANUAL_TASK_STATUSES as readonly string[]).includes(status);
}

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new DomainError(result.error.issues[0]?.message ?? 'Check the form and try again.');
  }
  return result.data;
}

function findOwnedTask(userId: string, taskId: string): TaskRecord {
  const task = getPlaceholderStore().tasks.find((candidate) => candidate.id === taskId && candidate.userId === userId);
  if (!task) throw new DomainError('That task was not found.');
  return task;
}

/**
 * Applies the deadline rules for one user. An open task past its deadline becomes Delayed,
 * and a Delayed task whose deadline has moved back to today or later returns to its earlier status.
 * Dates are YYYY-MM-DD strings in the user's timezone, so string comparison is chronological.
 */
export function syncDeadlineStatuses(userId: string, today: string): void {
  for (const task of getPlaceholderStore().tasks) {
    if (task.userId !== userId) continue;

    const isPastDeadline = task.deadline !== null && task.deadline < today;

    if (task.statusSource === 'system' && task.status === 'delayed' && !isPastDeadline) {
      task.status = task.statusBeforeDelay ?? 'not-started';
      task.statusSource = 'user';
      task.statusBeforeDelay = null;
    } else if (isPastDeadline && isActiveStatus(task.status)) {
      task.statusBeforeDelay = task.status;
      task.status = 'delayed';
      task.statusSource = 'system';
    }
  }
}

function applyManualStatus(task: TaskRecord, status: ManualTaskStatus, now: Date): void {
  task.status = status;
  task.statusSource = 'user';
  task.statusBeforeDelay = null;
  task.completedAt = status === 'completed' ? (task.completedAt ?? now) : null;
  task.updatedAt = now;
}

export function listTasks(userId: string, filters: TaskFilters, today: string): TaskRecord[] {
  syncDeadlineStatuses(userId, today);

  const statusMatches = (task: TaskRecord): boolean => {
    const filter = filters.status;
    if (filter === 'all') return true;
    if (filter === 'open') return OPEN_STATUSES.includes(task.status);
    return task.status === filter;
  };
  const query = filters.query.toLocaleLowerCase();
  const deadlineMatches = (task: TaskRecord): boolean => {
    if (filters.deadline === 'all') return true;
    if (filters.deadline === 'none') return task.deadline === null;
    if (!task.deadline) return false;
    if (filters.deadline === 'overdue') return task.deadline < today && task.status !== 'completed';
    if (filters.deadline === 'today') return task.deadline === today && task.status !== 'completed';
    return task.deadline > today && task.status !== 'completed';
  };

  return getPlaceholderStore()
    .tasks.filter((task) => task.userId === userId && statusMatches(task) && deadlineMatches(task))
    .filter((task) => !query || [task.name, task.summary, task.description, task.notes].some((value) => value.toLocaleLowerCase().includes(query)))
    .sort((a, b) => {
      if (filters.sort === 'name-asc') return a.name.localeCompare(b.name);
      if (filters.sort === 'deadline-desc') {
        if (a.deadline === b.deadline) return b.createdAt.getTime() - a.createdAt.getTime();
        if (a.deadline === null) return -1;
        if (b.deadline === null) return 1;
        return b.deadline.localeCompare(a.deadline);
      }
      if (a.deadline === b.deadline) return b.createdAt.getTime() - a.createdAt.getTime();
      if (a.deadline === null) return 1;
      if (b.deadline === null) return -1;
      return a.deadline.localeCompare(b.deadline);
    });
}

export function getTaskCounts(userId: string, today: string): { open: number; delayed: number; completed: number } {
  syncDeadlineStatuses(userId, today);
  const userTasks = getPlaceholderStore().tasks.filter((task) => task.userId === userId);

  return {
    open: userTasks.filter((task) => OPEN_STATUSES.includes(task.status)).length,
    delayed: userTasks.filter((task) => task.status === 'delayed').length,
    completed: userTasks.filter((task) => task.status === 'completed').length,
  };
}

export function createTask(userId: string, input: unknown, today: string): void {
  const data = validate(taskInputSchema, input);
  const now = new Date();
  const task: TaskRecord = {
    id: randomUUID(),
    userId,
    name: data.name,
    summary: data.summary,
    description: data.description,
    notes: data.notes,
    deadline: data.deadline === '' ? null : data.deadline,
    status: 'not-started',
    statusSource: 'user',
    statusBeforeDelay: null,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  applyManualStatus(task, data.status, now);

  getPlaceholderStore().tasks.push(task);
  syncDeadlineStatuses(userId, today);
}

export function updateTask(userId: string, taskId: string, input: unknown, today: string): void {
  const task = findOwnedTask(userId, taskId);
  const data = validate(taskInputSchema, input);
  const now = new Date();

  Object.assign(task, {
    name: data.name,
    summary: data.summary,
    description: data.description,
    notes: data.notes,
    deadline: data.deadline === '' ? null : data.deadline,
  });
  applyManualStatus(task, data.status, now);
  syncDeadlineStatuses(userId, today);
}

export function setTaskStatus(userId: string, taskId: string, status: unknown, today: string): void {
  if (typeof status !== 'string' || !isManualStatus(status)) {
    throw new DomainError('Choose a status from the list.');
  }
  const task = findOwnedTask(userId, taskId);

  applyManualStatus(task, status, new Date());
  syncDeadlineStatuses(userId, today);
}

export function completeTasks(userId: string, taskIds: string[], today: string): void {
  if (taskIds.length === 0 || taskIds.length > 100) throw new DomainError('Select between 1 and 100 tasks.');
  const uniqueIds = [...new Set(taskIds)];
  if (uniqueIds.length !== taskIds.length) throw new DomainError('The selected tasks contain duplicates.');
  const tasks = uniqueIds.map((taskId) => findOwnedTask(userId, taskId));
  const now = new Date();
  tasks.forEach((task) => applyManualStatus(task, 'completed', now));
  syncDeadlineStatuses(userId, today);
}

export function deleteTask(userId: string, taskId: string): void {
  const store = getPlaceholderStore();
  const task = findOwnedTask(userId, taskId);

  store.tasks = store.tasks.filter((candidate) => candidate.id !== task.id);
}
