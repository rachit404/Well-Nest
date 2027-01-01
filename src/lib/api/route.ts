import 'server-only';
import { NextResponse } from 'next/server';
import { classifyError, controlStatus } from '@/lib/errors/handler';
import { record, requestId, statusCode, withRequest } from '@/lib/logging/server';
import type { Route } from '@/lib/logging/events';

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data, requestId: requestId() }, { status });
}
export function apiError(status: number, message: string) {
  return NextResponse.json({ ok: false, code: statusCode(status), error: message, requestId: requestId() }, { status });
}

export function apiRoute<Args extends unknown[]>(route: Extract<Route, `/api/${string}`>,
  method: 'GET' | 'POST', handler: (...args: Args) => Promise<Response>) {
  return (...args: Args) => withRequest(route, async () => {
    const start = performance.now();
    let status = 500;
    try {
      let response: Response;
      try {
        response = await handler(...args);
      } catch (error) {
        status = controlStatus(error) ?? 500;
        const failure = classifyError(error);
        response = apiError(failure.status, failure.message);
      }
      status = response.status;
      try {
        response.headers.set('X-Request-Id', requestId());
        return response;
      } catch {
        // Native redirects and fetch responses have immutable headers.
        const headers = new Headers(response.headers);
        headers.set('X-Request-Id', requestId());
        return new Response(response.body, { status, statusText: response.statusText, headers });
      }
    } finally {
      record('api', start, status, { method: args[0] instanceof Request && args[0].method === 'HEAD' ? 'HEAD' : method });
    }
  });
}
