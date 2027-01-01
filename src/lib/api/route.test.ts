import { expect, it, vi } from 'vitest';
import { writeEvents } from '@/lib/logging/writer';
import { dependency } from '@/lib/logging/server';
import { runAction } from '@/lib/actions/run-action';
import { DomainError } from '@/lib/errors/domain-error';
import { apiRoute } from './route';

it('redacts exceptions and correlates dependency failures once per request', async () => {
  const handler = apiRoute('/api/export','GET', async () => dependency('mongodb', async () => {
    throw new Error('SECRET');
  }));
  const responses = await Promise.all([handler(), handler()]);
  const ids = responses.map(r => r.headers.get('x-request-id'));
  expect(new Set(ids).size).toBe(2);
  for (const res of responses) {
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: 'Something went wrong. Try again.', code: 'INTERNAL',
      requestId: res.headers.get('x-request-id') });
  }
  const calls = vi.mocked(writeEvents).mock.calls;
  for (const id of ids) expect(calls.filter(([, key]) => key === id).map(([data]) => data.events[0]?.event))
    .toEqual(['dependency','api']);
  expect(JSON.stringify(calls)).not.toContain('SECRET');
});

it('keeps domain messages safe for actions and propagates framework redirects', async () => {
  expect(await runAction('/pb', async () => { throw new DomainError('Choose an account.'); }))
    .toEqual({ ok: false, error: 'Choose an account.' });
  const redirect = { digest: 'NEXT_REDIRECT;replace;/private;307;' };
  const task = async () => { throw redirect; };
  await expect(runAction('/pb', task)).rejects.toBe(redirect);
  await expect(apiRoute('/api/export','GET', task)()).rejects.toBe(redirect);
  expect(JSON.stringify(vi.mocked(writeEvents).mock.calls)).not.toContain('private');
});

it('preserves redirects, empty responses and request IDs', async () => {
  const redirect = await apiRoute('/api/export', 'GET', async () => Response.redirect('https://example.org/'))();
  expect(redirect.status).toBe(302);
  expect(redirect.headers.get('location')).toBe('https://example.org/');
  expect(redirect.headers.get('x-request-id')).toBeTruthy();
  const empty = await apiRoute('/api/logs', 'POST', async () => new Response(null, { status: 204 }))();
  expect(empty.status).toBe(204);
  expect(empty.body).toBeNull();
});
