'use server';

import { revalidatePath } from 'next/cache';
import { runAction, type ActionResult } from '@/lib/actions/run-action';
import { requireUser } from '@/lib/auth/session';
import { DomainError } from '@/lib/errors/domain-error';
import { MAX_TRANSACTION_IMPORT_BYTES, xlsxBufferToCsv } from '@/features/finance/lib/spreadsheet';
import * as financeService from '@/features/finance/services/finance.service';

async function runFinanceAction(task: (userId: string) => Promise<void>): Promise<ActionResult> {
  const user = await requireUser();
  const result = await runAction('/finances', () => task(user.id));
  if (result.ok) revalidatePath('/', 'layout');
  return result;
}

export async function createAccountAction(input: unknown): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.createAccount(userId, input));
}

export async function updateAccountAction(accountId: string, input: unknown): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.updateAccount(userId, accountId, input));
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

export async function updateGoalAction(goalId: string, input: unknown): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.updateGoal(userId, goalId, input));
}

export async function addToGoalAction(goalId: string, input: unknown): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.addToGoal(userId, goalId, input));
}

export async function deleteGoalAction(goalId: string): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.deleteGoal(userId, goalId));
}

export async function previewTransactionCsvAction(
  csvText: string,
): Promise<{ ok: true; rows: financeService.TransactionCsvPreview[] } | ActionResult> {
  const user = await requireUser();
  let rows: financeService.TransactionCsvPreview[] = [];
  const result = await runAction('/finances', async () => {
    rows = await financeService.previewTransactionCsv(user.id, csvText);
  });
  return result.ok ? { ok: true, rows } : result;
}

export async function previewTransactionFileAction(
  formData: FormData,
): Promise<{ ok: true; fileName: string; csvText: string; rows: financeService.TransactionCsvPreview[] } | ActionResult> {
  const user = await requireUser();
  let fileName = '';
  let csvText = '';
  let rows: financeService.TransactionCsvPreview[] = [];
  const result = await runAction('/finances', async () => {
    const file = formData.get('file');
    if (!(file instanceof File) || file.size === 0) {
      throw new DomainError('Choose a CSV or XLSX file to preview.');
    }
    if (file.size > MAX_TRANSACTION_IMPORT_BYTES) {
      throw new DomainError('Choose a file smaller than 500 KB.');
    }
    fileName = file.name;
    const lowerName = file.name.toLocaleLowerCase();
    if (lowerName.endsWith('.xlsx')) {
      csvText = xlsxBufferToCsv(await file.arrayBuffer());
    } else if (lowerName.endsWith('.csv')) {
      csvText = await file.text();
    } else {
      throw new DomainError('Choose a .csv or .xlsx file.');
    }
    rows = await financeService.previewTransactionCsv(user.id, csvText);
  });
  return result.ok ? { ok: true, fileName, csvText, rows } : result;
}

export async function importTransactionCsvAction(
  fileName: string,
  csvText: string,
  selectedLines?: number[],
): Promise<{ ok: true; rowsImported: number; rowsSkipped: number } | ActionResult> {
  const user = await requireUser();
  let rowsImported = 0;
  let rowsSkipped = 0;
  const result = await runAction('/finances', async () => {
    const record = await financeService.importTransactionCsv(user.id, fileName, csvText, selectedLines);
    rowsImported = record.rowsImported;
    rowsSkipped = record.rowsSkipped;
  });
  if (result.ok) revalidatePath('/', 'layout');
  return result.ok ? { ok: true, rowsImported, rowsSkipped } : result;
}

export async function reconcileAccountAction(
  accountId: string,
  date: string,
): Promise<{ ok: true; recordedBalancePaise: number } | ActionResult> {
  const user = await requireUser();
  let recordedBalancePaise = 0;
  const result = await runAction('/finances', async () => {
    recordedBalancePaise = await financeService.getAccountBalanceAtDate(user.id, accountId, date);
  });
  return result.ok ? { ok: true, recordedBalancePaise } : result;
}

export async function deleteTransactionImportAction(importId: string): Promise<ActionResult> {
  return runFinanceAction((userId) => financeService.deleteTransactionImport(userId, importId));
}
