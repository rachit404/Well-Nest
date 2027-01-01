import { afterEach, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const user = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth/session', () => ({ getCurrentUser: user }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

function request(host = 'localhost:3000', origin = 'http://localhost:3000') {
  return new Request('http://localhost:3000/api/pb/ocr', {
    method: 'POST', body: '%PDF-test',
    headers: { host, origin, 'content-type': 'application/pdf', 'content-length': '9' },
  });
}

it.each([
  ['production', 'true', 'auto', 'localhost:3000', 404],
  ['development', 'false', 'auto', 'localhost:3000', 404],
  ['development', 'true', 'tesseract', 'localhost:3000', 404],
  ['development', 'true', 'auto', 'example.com', 404],
  ['development', 'true', 'auto', 'localhost:3000', 401],
] as const)('gates OCR in %s with DEV_MODE=%s, %s on %s', async (env, dev, mode, host, status) => {
  vi.stubEnv('NODE_ENV', env);
  vi.stubEnv('DEV_MODE', dev);
  vi.stubEnv('PB_OCR_MODE', mode);
  user.mockResolvedValue(null);
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const { POST } = await import('./route');
  expect((await POST(request(host))).status).toBe(status);
  expect(fetch).not.toHaveBeenCalled();
});

it('rejects other origins and sends no original filename to Docker', async () => {
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('DEV_MODE', 'true');
  vi.stubEnv('PB_OCR_MODE', 'auto');
  user.mockResolvedValue({ id: 'demo' });
  const job_id = 'a'.repeat(32);
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ engines: [{ engine_id: 'rapidocr', available: true }] }))
    .mockResolvedValueOnce(Response.json({ job_id }))
    .mockResolvedValueOnce(Response.json({ job_id, status: 'COMPLETED' }))
    .mockResolvedValueOnce(Response.json({ status: 'COMPLETED', pages: [] }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetch);
  const { POST } = await import('./route');
  expect((await POST(request('localhost:3000', 'https://example.org'))).status).toBe(403);
  const result = await POST(request());
  expect(result.status).toBe(200);
  expect(result.headers.get('cache-control')).toBe('no-store');
  expect(fetch.mock.calls[1]![1].body.get('file').name).toBe('statement.pdf');
  expect(fetch.mock.calls.at(-1)![1].method).toBe('DELETE');
});
