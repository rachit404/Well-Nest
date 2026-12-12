'use server';

import { revalidatePath } from 'next/cache';
import { runAction, type ActionResult } from '@/lib/actions/run-action';
import { requireUser } from '@/lib/auth/session';
import * as financeService from '@/features/finance/services/finance.service';

async function runFinanceAction(task: (userId: string) => void): Promise<ActionResult> {
  const user = await requireUser();
  const result = await runAction(async () => task(user.id));
  if (result.ok) revalidatePath('/', 'layout');
  return result;
}

export async function createAccountAction(input: unknown): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.createAccount(userId, input));
}

export async function deleteAccountAction(accountId: string): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.deleteAccount(userId, accountId));
}

export async function createTransactionAction(input: unknown): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.createTransaction(userId, input));
}

export async function updateTransactionAction(transactionId: string, input: unknown): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.updateTransaction(userId, transactionId, input));
}

export async function deleteTransactionAction(transactionId: string): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.deleteTransaction(userId, transactionId));
}

export async function createGoalAction(input: unknown): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.createGoal(userId, input));
}

export async function addToGoalAction(goalId: string, input: unknown): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.addToGoal(userId, goalId, input));
}

export async function deleteGoalAction(goalId: string): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.deleteGoal(userId, goalId));
}
