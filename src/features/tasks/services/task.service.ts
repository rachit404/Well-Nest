import 'server-only';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { TaskFilters } from '@/features/tasks/lib/filters';
import { taskRepository } from '@/features/tasks/repositories/task.repository';
import { taskInputSchema } from '@/features/tasks/schemas/task.schema';
import {
  MANUAL_TASK_STATUSES,
  type ActiveTaskStatus,
  type ManualTaskStatus,
  type TaskRecord,
  type TaskStatus,
} from '@/features/tasks/types/task.types';
import { DomainError } from '@/lib/errors/domain-error';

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

async function findOwnedTask(userId: string, taskId: string): Promise<TaskRecord> {
  const task = await taskRepository.findById(userId, taskId);
  if (!task) throw new DomainError('That task was not found.');
  return task;
}

/**
 * Applies the deadline rules for one user. An open task past its deadline becomes Delayed,
 * and a Delayed task whose deadline has moved back to today or later returns to its earlier status.
 * Dates are YYYY-MM-DD strings in the user's timezone, so string comparison is chronological.
 */
export async function syncDeadlineStatuses(userId: string, today: string): Promise<TaskRecord[]> {
  const tasks = await taskRepository.listByUser(userId);
  const updates: Promise<void>[] = [];

  for (const task of tasks) {
    const isPastDeadline = task.deadline !== null && task.deadline < today;

    if (task.statusSource === 'system' && task.status === 'delayed' && !isPastDeadline) {
      const nextStatus = task.statusBeforeDelay ?? 'not-started';
      task.status = nextStatus;
      task.statusSource = 'user';
      task.statusBeforeDelay = null;
      updates.push(
        taskRepository.update(userId, task.id, {
          status: nextStatus,
          statusSource: 'user',
          statusBeforeDelay: null,
        }),
      );
    } else if (isPastDeadline && isActiveStatus(task.status)) {
      const previous = task.status;
      task.statusBeforeDelay = previous;
      task.status = 'delayed';
      task.statusSource = 'system';
      updates.push(
        taskRepository.update(userId, task.id, {
          statusBeforeDelay: previous,
          status: 'delayed',
          statusSource: 'system',
        }),
      );
    }
  }

  if (updates.length > 0) await Promise.all(updates);
  return tasks;
}

function manualStatusPatch(task: TaskRecord, status: ManualTaskStatus, now: Date): Partial<TaskRecord> {
  return {
    status,
    statusSource: 'user',
    statusBeforeDelay: null,
    completedAt: status === 'completed' ? (task.completedAt ?? now) : null,
    updatedAt: now,
  };
}

export async function listTasks(userId: string, filters: TaskFilters, today: string): Promise<TaskRecord[]> {
  const tasks = await syncDeadlineStatuses(userId, today);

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
    const isClosed = task.status === 'completed' || task.status === 'cancelled';
    if (filters.deadline === 'overdue') return task.deadline < today && !isClosed;
    if (filters.deadline === 'today') return task.deadline === today && !isClosed;
    return task.deadline > today && !isClosed;
  };

  return tasks
    .filter((task) => statusMatches(task) && deadlineMatches(task))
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

export async function listAllTasks(userId: string): Promise<TaskRecord[]> {
  return taskRepository.listByUser(userId);
}

export async function getTaskCounts(
  userId: string,
  today: string,
): Promise<{ open: number; delayed: number; completed: number }> {
  const userTasks = await syncDeadlineStatuses(userId, today);

  return {
    open: userTasks.filter((task) => OPEN_STATUSES.includes(task.status)).length,
    delayed: userTasks.filter((task) => task.status === 'delayed').length,
    completed: userTasks.filter((task) => task.status === 'completed').length,
  };
}

export async function createTask(userId: string, input: unknown, today: string): Promise<void> {
  const data = validate(taskInputSchema, input);
  const now = new Date();
  const base: TaskRecord = {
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

  await taskRepository.insert({ ...base, ...manualStatusPatch(base, data.status, now) });
  await syncDeadlineStatuses(userId, today);
}

export async function updateTask(userId: string, taskId: string, input: unknown, today: string): Promise<void> {
  const task = await findOwnedTask(userId, taskId);
  const data = validate(taskInputSchema, input);
  const now = new Date();

  await taskRepository.update(userId, taskId, {
    name: data.name,
    summary: data.summary,
    description: data.description,
    notes: data.notes,
    deadline: data.deadline === '' ? null : data.deadline,
    ...manualStatusPatch(task, data.status, now),
  });
  await syncDeadlineStatuses(userId, today);
}

export async function setTaskStatus(userId: string, taskId: string, status: unknown, today: string): Promise<void> {
  if (typeof status !== 'string' || !isManualStatus(status)) {
    throw new DomainError('Choose a status from the list.');
  }
  const task = await findOwnedTask(userId, taskId);
  await taskRepository.update(userId, taskId, manualStatusPatch(task, status, new Date()));
  await syncDeadlineStatuses(userId, today);
}

export async function completeTasks(userId: string, taskIds: string[], today: string): Promise<void> {
  if (taskIds.length === 0 || taskIds.length > 100) throw new DomainError('Select between 1 and 100 tasks.');
  const uniqueIds = [...new Set(taskIds)];
  if (uniqueIds.length !== taskIds.length) throw new DomainError('The selected tasks contain duplicates.');
  const tasks = await Promise.all(uniqueIds.map((taskId) => findOwnedTask(userId, taskId)));
  const now = new Date();
  await Promise.all(tasks.map((task) => taskRepository.update(userId, task.id, manualStatusPatch(task, 'completed', now))));
  await syncDeadlineStatuses(userId, today);
}

export async function deleteTask(userId: string, taskId: string): Promise<void> {
  const task = await findOwnedTask(userId, taskId);
  await taskRepository.delete(userId, task.id);
}

export async function deleteTasks(userId: string, taskIds: string[]): Promise<void> {
  if (taskIds.length === 0 || taskIds.length > 100) throw new DomainError('Select between 1 and 100 tasks.');
  const uniqueIds = [...new Set(taskIds)];
  if (uniqueIds.length !== taskIds.length) throw new DomainError('The selected tasks contain duplicates.');
  const owned = await Promise.all(uniqueIds.map((taskId) => findOwnedTask(userId, taskId)));
  await taskRepository.deleteMany(userId, owned.map((task) => task.id));
}
