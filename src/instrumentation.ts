import type { Instrumentation } from 'next';

export const onRequestError: Instrumentation.onRequestError = async (_error, _request, context) => {
  // Route handlers already record their own completion. Never copy framework error text.
  if (process.env.NEXT_RUNTIME !== 'nodejs' || context.routeType === 'route') return;
  const { frameworkFailure } = await import('@/lib/logging/server');
  await frameworkFailure(context.routePath, context.routeType);
};
