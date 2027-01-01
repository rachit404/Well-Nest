import { getCurrentUser } from '@/lib/auth/session';
import { apiError, apiRoute, apiSuccess } from '@/lib/api/route';
import { batch } from '@/lib/logging/events';
import { requestId } from '@/lib/logging/server';
import { writeEvents } from '@/lib/logging/writer';

const windows = new Map<string, { end: number; count: number }>();
function allowed(key: string) {
  const now = Date.now();
  let window = windows.get(key);
  if (!window || window.end <= now) {
    for (const [id, value] of windows) if (value.end <= now) windows.delete(id);
    if (windows.size >= 2048) return false;
    window = { end: now + 60000, count: 0 };
    windows.set(key, window);
  }
  return ++window.count <= 30;
}

export const POST = apiRoute('/api/logs', 'POST', async (request: Request) => {
  const origin = URL.parse(request.headers.get('origin') ?? '');
  if (!origin || origin.host !== request.headers.get('host') || !['http:', 'https:'].includes(origin.protocol)
    || (request.headers.has('sec-fetch-site') && request.headers.get('sec-fetch-site') !== 'same-origin')) {
    return apiError(403, 'Invalid origin.');
  }
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return apiError(415, 'Expected JSON.');
  const max = 8192;
  if (Number(request.headers.get('content-length')) > max) return apiError(413, 'Batch too large.');
  const user = await getCurrentUser();
  if (!user) return apiError(401, 'Sign in required.');
  if (!allowed(user.id)) return apiError(429, 'Too many batches.');
  const reader = request.body?.getReader();
  if (!reader) return apiError(400, 'Missing batch.');
  const bytes = new Uint8Array(max);
  let offset = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (offset + value.length > max) {
      void reader.cancel().catch(() => {});
      return apiError(413, 'Batch too large.');
    }
    bytes.set(value, offset);
    offset += value.length;
  }
  let data: unknown;
  try { data = JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset))); }
  catch { return apiError(400, 'Invalid JSON.'); }
  const parsed = batch.safeParse(data);
  if (!parsed.success) return apiError(400, 'Invalid activity batch.');
  const written = await writeEvents({ source: 'client', events: parsed.data }, requestId());
  return written ? apiSuccess({ accepted: parsed.data.length }) : apiError(503, 'Logging unavailable.');
});
