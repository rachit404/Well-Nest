import { DomainError } from '@/lib/errors/domain-error';

export type ActionResult = { ok: true } | { ok: false; error: string };

function isNextControlFlowError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'digest' in error && String(error.digest).startsWith('NEXT_');
}

export async function runAction(task: () => Promise<void>): Promise<ActionResult> {
  try {
    await task();
    return { ok: true };
  } catch (error) {
    // redirect() and notFound() work by throwing; they must reach Next.js unchanged.
    if (isNextControlFlowError(error)) throw error;
    if (error instanceof DomainError) return { ok: false, error: error.message };
    console.error('[WellNest] Action failed:', error instanceof Error ? error.name : 'unknown error');
    return { ok: false, error: 'Something went wrong. Try again.' };
  }
}
