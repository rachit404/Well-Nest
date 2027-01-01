'use server';

import { revalidatePath } from 'next/cache';
import { runAction, type ActionResult } from '@/lib/actions/run-action';
import { requireUser } from '@/lib/auth/session';
import { todayInTimeZone } from '@/lib/time/zoned-date';
import * as taskService from '@/features/tasks/services/task.service';

async function runTaskAction(task: (userId: string, today: string) => Promise<void>): Promise<ActionResult> {
  const user = await requireUser();
  const today = todayInTimeZone(user.timezone);
  const result = await runAction('/tasks', () => task(user.id, today));
  if (result.ok) revalidatePath('/', 'layout');
  return result;
}

export async function createTaskAction(input: unknown): Promise<ActionResult> {
  return runTaskAction((userId, today) => taskService.createTask(userId, input, today));
}

export async function updateTaskAction(taskId: string, input: unknown): Promise<ActionResult> {
  return runTaskAction((userId, today) => taskService.updateTask(userId, taskId, input, today));
}

export async function setTaskStatusAction(taskId: string, status: string): Promise<ActionResult> {
  return runTaskAction((userId, today) => taskService.setTaskStatus(userId, taskId, status, today));
}

export async function deleteTaskAction(taskId: string): Promise<ActionResult> {
  return runTaskAction((userId) => taskService.deleteTask(userId, taskId));
}

export async function completeSelectedTasksAction(taskIds: string[]): Promise<ActionResult> {
  return runTaskAction((userId, today) => taskService.completeTasks(userId, taskIds, today));
}

export async function deleteSelectedTasksAction(taskIds: string[]): Promise<ActionResult> {
  return runTaskAction((userId) => taskService.deleteTasks(userId, taskIds));
}
