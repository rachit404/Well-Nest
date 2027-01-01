import { record } from '@/lib/logging/server';
import { apiRoute } from '@/lib/api/route';
import { getCurrentUser } from '@/lib/auth/session';
import { saveReview } from '@/features/pb/services/save-review';

export const POST = apiRoute('/api/pb/review', 'POST', async (request: Request) => {
  const origin = URL.parse(request.headers.get('origin') ?? '');
  if (!origin || origin.host !== request.headers.get('host') ||
      request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return Response.json({ error: 'Invalid request.' }, { status: 403 });
  }
  if (Number(request.headers.get('content-length')) > 12 * 1024 * 1024) {
    return Response.json({ error: 'This batch is too large. Save fewer rows.' }, { status: 413 });
  }
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Sign in again in another tab, then retry.' }, { status: 401 });
  const start = performance.now();
  const result = await saveReview(user.id, await request.json().catch(() => null));
  if (!result.conflict && result.failed) record('warning', start, 503);
  return Response.json(result, { status: result.conflict ? 409 : 200 });
});
