import { NextResponse } from 'next/server';
import { expect, it, vi } from 'vitest';
import { getCurrentUser } from '@/lib/auth/session';
import { MODE_COOKIE, THEMES, THEME_COOKIE } from '@/lib/config/preferences';
import { POST } from './route';

vi.mock('@/lib/auth/session', () => ({ getCurrentUser: vi.fn() }));

function request(key: string, value: string, origin = 'http://localhost:3000') {
  return new Request('http://localhost:3000/api/preferences', {
    method: 'POST',
    headers: { host: 'localhost:3000', origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value }),
  });
}

it.each([
  ['mode', 'standard', MODE_COOKIE],
  ['mode', 'advanced', MODE_COOKIE],
])('confirms %s %s and sets the matching cookie', async (key, value, cookie) => {
  vi.mocked(getCurrentUser).mockResolvedValueOnce({ id: '1', username: 'demo', timezone: 'Asia/Kolkata' });
  const response = await POST(request(key, value));
  expect(await response.json()).toEqual({ ok: true, key, value });
  if (!(response instanceof NextResponse)) throw new Error('Missing cookie response');
  expect(response.cookies.get(cookie)).toMatchObject({ value, httpOnly: true, path: '/' });
});

it.each(THEMES)('allows the sign-in page to select %s without a session', async value => {
  vi.mocked(getCurrentUser).mockResolvedValue(null);
  const response = await POST(request('theme', value));
  if (!(response instanceof NextResponse)) throw new Error('Missing cookie response');
  expect(response.cookies.get(THEME_COOKIE)).toMatchObject({ value, httpOnly: true, path: '/' });
  expect(response.cookies.has(MODE_COOKIE)).toBe(false);
});

it('returns JSON on session expiry without redirecting or changing preferences', async () => {
  vi.mocked(getCurrentUser).mockResolvedValueOnce(null);
  const response = await POST(request('mode', 'advanced'));
  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ ok: false });
  expect(response.headers.has('set-cookie')).toBe(false);
});

it('rejects invalid values and cross-site requests', async () => {
  expect((await POST(request('mode', 'pulse'))).status).toBe(400);
  expect((await POST(request('mode', 'standard', 'https://example.org'))).status).toBe(403);
});
