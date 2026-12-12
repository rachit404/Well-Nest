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
import { loginSchema, signupSchema } from '../schemas/auth.schema';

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
  if (userRepository.findByUsername(username)) throw new DomainError('That username is taken.');

  const now = new Date();
  const userId = randomUUID();
  userRepository.insert({
    id: userId,
    username,
    passwordHash,
    timezone: DEFAULT_TIMEZONE,
    createdAt: now,
    updatedAt: now,
  });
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
  const user = userRepository.findByUsername(username);
  const passwordMatches = await verifyPassword(
    parsed.data.password,
    user?.passwordHash ?? (await getTimingDecoyHash()),
  );
  if (!user || !passwordMatches) throw new DomainError('Invalid username or password.');

  resetRateLimit(rateKey);
  return createSession(user.id);
}

export function updateTimezone(userId: string, timezone: string): void {
  if (!(TIMEZONE_OPTIONS as readonly string[]).includes(timezone)) {
    throw new DomainError('Choose a timezone from the list.');
  }
  userRepository.updateTimezone(userId, timezone);
}
