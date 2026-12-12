'use server';

import { redirect } from 'next/navigation';
import { LOGIN_PATH } from '@/lib/auth/constants';
import { revokeCurrentSession, setSessionCookie } from '@/lib/auth/session';
import { safeNextPath } from '@/lib/auth/safe-redirect';
import { runAction, type ActionResult } from '@/lib/actions/run-action';
import { signIn, signUp } from './services/auth.service';

export async function loginAction(input: { username: string; password: string; next?: string }): Promise<ActionResult> {
  const result = await runAction(async () => {
    const session = await signIn(input);
    await setSessionCookie(session.token, session.expiresAt);
  });
  if (!result.ok) return result;
  redirect(safeNextPath(input.next));
}

export async function signupAction(input: { username: string; password: string }): Promise<ActionResult> {
  const result = await runAction(async () => {
    const session = await signUp(input);
    await setSessionCookie(session.token, session.expiresAt);
  });
  if (!result.ok) return result;
  redirect('/');
}

export async function logoutAction(): Promise<void> {
  await revokeCurrentSession();
  redirect(LOGIN_PATH);
}
