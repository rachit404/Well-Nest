'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { changePassword, updateTimezone, updateUsername } from '@/features/auth/services/auth.service';
import { requireUser } from '@/lib/auth/session';
import { observeAction, runAction, type ActionResult } from '@/lib/actions/run-action';
import {
  PREFERENCE_COOKIE_MAX_AGE_SECONDS,
  TASK_VIEW_COOKIE,
  TASK_VIEWS,
  type TaskView,
} from '@/lib/config/preferences';

async function setPreferenceCookie(name: string, value: string): Promise<void> {
  (await cookies()).set(name, value, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: PREFERENCE_COOKIE_MAX_AGE_SECONDS,
  });
  revalidatePath('/', 'layout');
}

export async function setTaskViewAction(view: TaskView): Promise<void> {
  if (!TASK_VIEWS.includes(view)) return;
  await observeAction('/tasks', () => setPreferenceCookie(TASK_VIEW_COOKIE, view));
}

export async function updateTimezoneAction(timezone: string): Promise<ActionResult> {
  const user = await requireUser();
  const result = await runAction('/settings', async () => updateTimezone(user.id, timezone));
  if (result.ok) revalidatePath('/', 'layout');
  return result;
}

export async function updateUsernameAction(input: { username: string; currentPassword: string }): Promise<ActionResult> {
  const user = await requireUser();
  const result = await runAction('/settings', async () => updateUsername(user.id, input));
  if (result.ok) revalidatePath('/', 'layout');
  return result;
}

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  const user = await requireUser();
  return runAction('/settings', async () => changePassword(user.id, input));
}
