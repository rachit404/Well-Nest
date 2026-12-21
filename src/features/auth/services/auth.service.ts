import 'server-only';
import { randomUUID } from 'node:crypto';
import { createSession } from '@/lib/auth/session';
import { DEFAULT_TIMEZONE, TIMEZONE_OPTIONS } from '@/lib/config/preferences';
import { DomainError } from '@/lib/errors/domain-error';
import { hashPassword, verifyPassword } from '@/lib/security/passwords';
import { consumeRateLimit, resetRateLimit } from '@/lib/security/rate-limit';
import { z } from 'zod';
import { ensureDemoAccount } from '../demo-account';
import { userRepository } from '../repositories/user.repository';
import { changePasswordSchema, loginSchema, signupSchema, usernameUpdateSchema } from '../schemas/auth.schema';

const LOGIN_RATE_LIMIT = { limit: 5, windowMs: 15 * 60 * 1000 };

let timingDecoyHash: Promise<string> | undefined;

/** Keeps unknown-username responses as slow as wrong-password responses. */
function getTimingDecoyHash(): Promise<string> {
  timingDecoyHash ??= hashPassword('decoy-password-for-timing-only');
  return timingDecoyHash;
}

function firstIssueMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Check the form and try again.';
}

export async function signUp(input: unknown): Promise<{ token: string; expiresAt: Date }> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) throw new DomainError(firstIssueMessage(parsed.error));

  const username = parsed.data.username.toLowerCase();
  await ensureDemoAccount();

  const passwordHash = await hashPassword(parsed.data.password);
  if (await userRepository.findByUsername(username)) throw new DomainError('That username is taken.');

  const now = new Date();
  const userId = randomUUID();
  try {
    await userRepository.insert({
      id: userId,
      username,
      passwordHash,
      timezone: DEFAULT_TIMEZONE,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      throw new DomainError('That username is taken.');
    }
    throw error;
  }
  return createSession(userId);
}

export async function signIn(input: unknown): Promise<{ token: string; expiresAt: Date }> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) throw new DomainError(firstIssueMessage(parsed.error));

  const username = parsed.data.username.toLowerCase();
  const rateKey = `login:${username}`;
  const attempt = consumeRateLimit(rateKey, LOGIN_RATE_LIMIT);
  if (!attempt.allowed) {
    const minutes = Math.ceil(attempt.retryAfterSeconds / 60);
    throw new DomainError(`Too many sign-in attempts. Wait ${minutes} minute${minutes === 1 ? '' : 's'} and try again.`);
  }

  await ensureDemoAccount();
  const user = await userRepository.findByUsername(username);
  const passwordMatches = await verifyPassword(
    parsed.data.password,
    user?.passwordHash ?? (await getTimingDecoyHash()),
  );
  if (!user || !passwordMatches) throw new DomainError('Invalid username or password.');

  resetRateLimit(rateKey);
  return createSession(user.id);
}

export async function updateTimezone(userId: string, timezone: string): Promise<void> {
  if (!(TIMEZONE_OPTIONS as readonly string[]).includes(timezone)) {
    throw new DomainError('Choose a timezone from the list.');
  }
  return userRepository.updateTimezone(userId, timezone);
}

export async function updateUsername(userId: string, input: unknown): Promise<void> {
  const parsed = usernameUpdateSchema.safeParse(input);
  if (!parsed.success) throw new DomainError(firstIssueMessage(parsed.error));
  const user = await userRepository.findById(userId);
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    throw new DomainError('Current password is incorrect.');
  }
  const username = parsed.data.username.toLowerCase();
  const existing = await userRepository.findByUsername(username);
  if (existing && existing.id !== userId) throw new DomainError('That username is already taken.');
  try {
    await userRepository.updateUsername(userId, username);
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      throw new DomainError('That username is already taken.');
    }
    throw error;
  }
}

export async function changePassword(userId: string, input: unknown): Promise<void> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) throw new DomainError(firstIssueMessage(parsed.error));
  const user = await userRepository.findById(userId);
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    throw new DomainError('Current password is incorrect.');
  }
  await userRepository.updatePassword(userId, await hashPassword(parsed.data.newPassword));
}
