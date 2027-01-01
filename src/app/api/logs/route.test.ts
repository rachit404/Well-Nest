import { beforeEach, expect, it, vi } from 'vitest';
import { writeEvents } from '@/lib/logging/writer';
import { POST } from './route';

const user = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth/session', () => ({ getCurrentUser: user }));
beforeEach(() => {
  vi.clearAllMocks();
  user.mockResolvedValue({ id: crypto.randomUUID() });
});
const item = { event: 'activation', action: 'review.save', input: 'keyboard', route: '/pb' };
const host = 'localhost:3000';
function post(body: unknown, origin = 'http://' + host, type = 'application/json') {
  return POST(new Request('http://' + host + '/api/logs', {
    method: 'POST', headers: { host, origin, 'content-type': type }, body: JSON.stringify(body),
  }));
}

it('assigns a shared request ID and emits one completion without recording the payload', async () => {
  const result = await post([item]);
  const id = result.headers.get('x-request-id');
  expect(await result.json()).toEqual({ ok: true, data: { accepted: 1 }, requestId: id });
  expect(writeEvents).toHaveBeenCalledTimes(2);
  expect(writeEvents).toHaveBeenNthCalledWith(1, { source: 'client', events: [item] }, id);
  expect(writeEvents).toHaveBeenNthCalledWith(2, { source: 'server', events: [
    expect.objectContaining({ status: 200, event: 'api', route: '/api/logs' }),
  ] }, id);
});

it('rejects cross-site, unauthenticated, oversized and malformed events without leaking input', async () => {
  expect((await post([item], 'https://elsewhere.invalid')).status).toBe(403);
  expect((await post([item], undefined, 'text/plain')).status).toBe(415);
  user.mockResolvedValueOnce(null);
  expect((await post([item])).status).toBe(401);
  expect((await post('x'.repeat(8200))).status).toBe(413);
  for (const input of [[], Array(21).fill(item), [{ ...item, source: 'server' }],
    [{ ...item, route: '/pb?SECRET' }], [{ ...item, action: 'SECRET\n' }],
    [{ event: 'location', route: '/', lat: 1.1234, lon: 2 }]]) {
    expect((await post(input)).status).toBe(400);
  }
  expect(JSON.stringify(vi.mocked(writeEvents).mock.calls)).not.toContain('SECRET');
  expect(vi.mocked(writeEvents).mock.calls.every(([input]) => input.source === 'server')).toBe(true);
});

it('limits per user and reports a failed log write safely', async () => {
  vi.mocked(writeEvents).mockResolvedValueOnce(false);
  expect((await post([item])).status).toBe(503);
  for (let i = 1; i < 30; i++) expect((await post([item])).status).toBe(200);
  expect((await post([item])).status).toBe(429);
});
