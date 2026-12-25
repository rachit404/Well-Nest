import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

describe('createSession', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('sets the session expiry to five minutes after creation', async () => {
    vi.stubEnv('MONGODB_URI', '');
    vi.stubEnv('SESSION_MAX_AGE_MINUTES', '');
    const now = new Date('2026-12-19T08:30:00.000Z');
    const { createSession } = await import('./session');
    vi.useFakeTimers();
    vi.setSystemTime(now);

    const session = await createSession('test-user');

    expect(session.expiresAt.getTime() - now.getTime()).toBe(5 * 60 * 1000);
  }, 15_000);
});
