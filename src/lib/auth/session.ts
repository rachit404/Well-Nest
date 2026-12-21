import 'server-only';
import { createHmac, randomBytes } from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import mongoose, { Schema } from 'mongoose';
import { SESSION_COOKIE, LOGIN_PATH } from '@/lib/auth/constants';
import { EnvironmentConfigurationError, getServerEnv } from '@/lib/config/env';
import { connectToDatabase, DatabaseUnavailableError } from '@/lib/database/mongodb';
import { getPlaceholderStore } from '@/lib/placeholder/store';
import { userRepository } from '@/features/auth/repositories/user.repository';
import type { SessionRecord } from '@/features/auth/types/auth.types';

export type CurrentUser = {
  id: string;
  username: string;
  timezone: string;
};

const MINUTE_MS = 60 * 1000;

type SessionDocument = Omit<SessionRecord, 'id'> & { _id: string };

const sessionSchema = new Schema<SessionDocument>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    createdAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true, index: true },
  },
  { versionKey: false },
);

function isMongoConfigured(): boolean {
  return getServerEnv().MONGODB_URI !== undefined;
}

async function getSessionModel() {
  await connectToDatabase();
  return (mongoose.models.WellNestSession as mongoose.Model<SessionDocument> | undefined)
    ?? mongoose.model<SessionDocument>('WellNestSession', sessionSchema);
}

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
  return getServerEnv().SESSION_MAX_AGE_MINUTES * MINUTE_MS;
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + sessionMaxAgeMs());
  const id = hashSessionToken(token);
  if (isMongoConfigured()) {
    const Session = await getSessionModel();
    await Session.deleteMany({ expiresAt: { $lte: now } });
    await Session.create({ _id: id, userId, createdAt: now, expiresAt });
  } else {
    const store = getPlaceholderStore();
    store.sessions = store.sessions.filter((session) => session.expiresAt > now);
    store.sessions.push({ id, userId, createdAt: now, expiresAt });
  }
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
    if (isMongoConfigured()) {
      const Session = await getSessionModel();
      await Session.deleteOne({ _id: id });
    } else {
      const store = getPlaceholderStore();
      store.sessions = store.sessions.filter((session) => session.id !== id);
    }
  }
  (await cookies()).delete(SESSION_COOKIE);
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const id = hashSessionToken(token);
  let userId: string | undefined;
  if (isMongoConfigured()) {
    const Session = await getSessionModel();
    const session = await Session.findOne({ _id: id, expiresAt: { $gt: new Date() } }).lean();
    userId = session?.userId;
  } else {
    const store = getPlaceholderStore();
    const session = store.sessions.find((candidate) => candidate.id === id);
    if (!session || session.expiresAt <= new Date()) return null;
    userId = session.userId;
  }
  if (!userId) return null;

  const user = await userRepository.findById(userId);
  if (!user) return null;

  return { id: user.id, username: user.username, timezone: user.timezone };
});

export async function requireUser(): Promise<CurrentUser> {
  let user: CurrentUser | null;
  try {
    user = await getCurrentUser();
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      redirect(`${LOGIN_PATH}?status=database-unavailable`);
    }
    throw error;
  }
  if (!user) redirect(LOGIN_PATH);
  return user;
}
