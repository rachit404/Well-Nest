import 'server-only';
import { randomUUID } from 'node:crypto';
import { DEFAULT_TIMEZONE } from '@/lib/config/preferences';
import { seedDemoRecords } from '@/lib/placeholder/demo-data';
import { getPlaceholderStore, isPlaceholderModeActive } from '@/lib/placeholder/store';
import { hashPassword } from '@/lib/security/passwords';

/**
 * Placeholder-only sign-in for previewing the app before MongoDB is connected.
 * The account exists only in the placeholder store, which refuses to run in
 * production. Delete this file when the MongoDB user repository replaces the store.
 */
export const DEMO_USERNAME = 'rachit';
export const DEMO_PASSWORD = 'rachit123';

export async function ensureDemoAccount(): Promise<void> {
  const store = getPlaceholderStore();
  const exists = () => store.users.some((user) => user.username === DEMO_USERNAME);
  if (exists()) return;

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  if (exists()) return;

  const now = new Date();
  const userId = randomUUID();
  store.users.push({
    id: userId,
    username: DEMO_USERNAME,
    passwordHash,
    timezone: DEFAULT_TIMEZONE,
    createdAt: now,
    updatedAt: now,
  });
  seedDemoRecords(store, userId, DEFAULT_TIMEZONE, now);
}

/** Shown on the login page only while placeholder data is active. */
export function getDemoCredentialsForDisplay(): { username: string; password: string } | null {
  return isPlaceholderModeActive() ? { username: DEMO_USERNAME, password: DEMO_PASSWORD } : null;
}
