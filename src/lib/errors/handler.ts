import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { DomainError } from './domain-error';

export function controlStatus(error: unknown) {
  const digest = typeof error === 'object' && error && 'digest' in error ? String(error.digest) : '';
  if (digest.startsWith('NEXT_REDIRECT')) return 307;
  if (digest.startsWith('NEXT_HTTP_ERROR_FALLBACK')) return Number(digest.split(';')[1]) || 404;
  if (digest.startsWith('NEXT_')) return 500;
}

export function classifyError(error: unknown) {
  if (controlStatus(error)) throw error;
  unstable_rethrow(error);
  if (error instanceof DomainError) return { status: 400, message: error.message };
  if (error instanceof Error) {
    switch (error.name) {
      case 'DatabaseUnavailableError': case 'DatabaseNotConfiguredError':
      case 'MongooseServerSelectionError': case 'MongoServerSelectionError':
        return { status: 503, message: 'Database temporarily unavailable. Try again later.' };
      case 'TimeoutError': return { status: 504, message: 'The request timed out. Try again.' };
      case 'AbortError': return { status: 499, message: 'Request cancelled.' };
      case 'ZodError': return { status: 400, message: 'Check your input and try again.' };
    }
  }
  return { status: 500, message: 'Something went wrong. Try again.' };
}
