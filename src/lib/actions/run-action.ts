import { classifyError, controlStatus } from '@/lib/errors/handler';
import { record, withRequest } from '@/lib/logging/server';
import type { Route } from '@/lib/logging/events';

export type ActionResult = { ok: true } | { ok: false; error: string };

export function observeAction<T>(route: Route, task: () => Promise<T>, onFailure?: (message: string) => T): Promise<T> {
  return withRequest(route, async () => {
    const start = performance.now();
    let status = 200;
    try {
      return await task();
    } catch (error) {
      status = controlStatus(error) ?? 500;
      const failure = classifyError(error);
      status = failure.status;
      if (onFailure) return onFailure(failure.message);
      throw error;
    } finally {
      record('action', start, status, { method: 'ACTION' });
    }
  });
}

export function runAction(route: Route, task: () => Promise<void>): Promise<ActionResult> {
  return observeAction<ActionResult>(route, async () => {
    await task();
    return { ok: true };
  }, error => ({ ok: false, error }));
}
