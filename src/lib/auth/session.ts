import 'server-only';
import { createHmac, randomBytes } from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE, LOGIN_PATH } from '@/lib/auth/constants';
import { EnvironmentConfigurationError, getServerEnv } from '@/lib/config/env';
import { getPlaceholderStore } from '@/lib/placeholder/store';

export type CurrentUser = {
  id: string;
  username: string;
  timezone: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

const globalWithDevSecret = globalThis as typeof globalThis & { wellnestDevSessionSecret?: string };

/**
 * AUTH_SECRET keys the session hash. Production must set it. Development
 * generates a random per-process secret so sessions never rely on a known default.
 */
function getSessionSecret(): string {
  const { AUTH_SECRET, NODE_ENV } = getServerEnv();
  if (AUTH_SECRET) return AUTH_SECRET;
  if (NODE_ENV === 'production') {
    throw new EnvironmentConfigurationError('AUTH_SECRET is required in production. See docs/ENVIRONMENT_SETUP.md.');
  }
  globalWithDevSecret.wellnestDevSessionSecret ??= randomBytes(32).toString('base64url');
  return globalWithDevSecret.wellnestDevSessionSecret;
}

function hashSessionToken(token: string): string {
  return createHmac('sha256', getSessionSecret()).update(token).digest('hex');
}

function sessionMaxAgeMs(): number {
  return getServerEnv().SESSION_MAX_AGE_DAYS * DAY_MS;
}

export function createSession(userId: string): { token: string; expiresAt: Date } {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + sessionMaxAgeMs());
  const store = getPlaceholderStore();

  store.sessions = store.sessions.filter((session) => session.expiresAt > now);
  store.sessions.push({ id: hashSessionToken(token), userId, createdAt: now, expiresAt });
  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const isProduction = getServerEnv().NODE_ENV === 'production';
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    // Outside production the preview runs inside a cross-site frame, so the cookie must be sent there.
    sameSite: isProduction ? 'lax' : 'none',
    secure: true,
    path: '/',
    expires: expiresAt,
  });
}

export async function revokeCurrentSession(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) {
    const id = hashSessionToken(token);
    const store = getPlaceholderStore();
    store.sessions = store.sessions.filter((session) => session.id !== id);
  }
  (await cookies()).delete(SESSION_COOKIE);
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const store = getPlaceholderStore();
  const id = hashSessionToken(token);
  const session = store.sessions.find((candidate) => candidate.id === id);
  if (!session || session.expiresAt <= new Date()) return null;

  const user = store.users.find((candidate) => candidate.id === session.userId);
  if (!user) return null;

  return { id: user.id, username: user.username, timezone: user.timezone };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN_PATH);
  return user;
}
