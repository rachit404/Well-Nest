'use server';

import { revalidatePath } from 'next/cache';
import { runAction, type ActionResult } from '@/lib/actions/run-action';
import { requireUser } from '@/lib/auth/session';
import * as pbService from '@/features/pb/services/pb.service';

async function runPbAction(task: (userId: string) => unknown | Promise<unknown>): Promise<ActionResult> {
  const user = await requireUser();
  const result = await runAction('/pb', async () => {
    await Promise.resolve(task(user.id));
  });
  if (result.ok) revalidatePath('/pb', 'page');
  return result;
}

export async function createPbAccountAction(input: unknown) {
  let accountId = '';
  const result = await runPbAction(async userId => {
    accountId = (await pbService.createPbAccount(userId, input)).id;
  });
  return result.ok ? { ok: true as const, accountId } : result;
}

export async function schedulePbAccountDeletionAction(accountId: string): Promise<ActionResult> {
  return runPbAction((userId) => pbService.schedulePbAccountDeletion(userId, accountId));
}

export async function restorePbAccountAction(accountId: string): Promise<ActionResult> {
  return runPbAction((userId) => pbService.restorePbAccount(userId, accountId));
}

export async function createPbEntryAction(input: unknown): Promise<ActionResult> {
  return runPbAction((userId) => pbService.createPbEntry(userId, input));
}

export async function updatePbEntryAction(entryId: string, input: unknown): Promise<ActionResult> {
  return runPbAction((userId) => pbService.updatePbEntry(userId, entryId, input));
}

export async function deletePbEntryAction(entryId: string): Promise<ActionResult> {
  return runPbAction((userId) => pbService.deletePbEntry(userId, entryId));
}

export async function deletePbEntriesAction(entryIds: unknown): Promise<ActionResult> {
  return runPbAction((userId) => pbService.deletePbEntries(userId, entryIds));
}

export async function deleteAllPbEntriesAction(): Promise<ActionResult> {
  return runPbAction((userId) => pbService.deleteAllPbEntries(userId));
}
