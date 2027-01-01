import 'server-only';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { writeEvents } from './writer';
import { page, type Operation, type Route } from './events';

const context = new AsyncLocalStorage<{ requestId: string; route: Route }>();
export function withRequest<T>(route: Route, task: () => T) {
  return context.run({ requestId: randomUUID(), route }, task);
}
export function requestId() {
  return context.getStore()?.requestId ?? randomUUID();
}
export function statusCode(status: number): Operation['code'] {
  if (status < 400) return undefined;
  switch (status) {
    case 401: return 'UNAUTHENTICATED';
    case 403: return 'FORBIDDEN';
    case 404: return 'NOT_FOUND';
    case 409: return 'CONFLICT';
    case 413: return 'TOO_LARGE';
    case 429: return 'RATE_LIMIT';
    case 499: return 'CANCELLED';
    case 503: return 'UNAVAILABLE';
    case 408: case 504: return 'TIMEOUT';
    default: return status >= 500 ? 'INTERNAL' : 'INVALID_INPUT';
  }
}
export function record(event: Operation['event'], start: number, status: number,
  details: Pick<Operation,'method'|'dependency'> = {}) {
  const route = context.getStore()?.route ?? 'other';
  void writeEvents({ source: 'server', events: [{
    event, route, ...details, status, code: statusCode(status),
    outcome: status >= 500 ? 'failed' : status >= 400 ? 'rejected' : status >= 300 ? 'redirect' : 'success',
    durationMs: Math.max(0, Math.round(performance.now() - start)),
  }] }, requestId());
}

export async function dependency<T>(name: NonNullable<Operation['dependency']>, task: () => Promise<T>) {
  const start = performance.now();
  let status = 503;
  try {
    const result = await task();
    status = result instanceof Response ? result.status : 200;
    return result;
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') status = 504;
    throw error;
  } finally {
    record('dependency', start, status, { dependency: name });
  }
}

export function frameworkFailure(path: string, event: 'render' | 'action' | 'proxy') {
  const route = page.safeParse(path.replace(/^\/\([^/]+\)/, '').replace(/\/page$/, '') || '/').data ?? 'other';
  return writeEvents({ source: 'server', events: [{ event, route, status: 500,
    code: 'INTERNAL', outcome: 'failed', durationMs: 0 }] }, requestId());
}
