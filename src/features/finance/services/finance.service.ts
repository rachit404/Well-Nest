import 'server-only';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { parseCsv } from '@/features/finance/lib/csv';
import type { TransactionFilters } from '@/features/finance/lib/filters';
import { financeRepository } from '@/features/finance/repositories/finance.repository';
import {
  accountInputSchema,
  goalInputSchema,
  goalSavingsSchema,
  transactionInputSchema,
} from '@/features/finance/schemas/finance.schema';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TRANSFER_CATEGORY,
  type AccountRecord,
  type AccountWithBalance,
  type GoalRecord,
  type TransactionImportRecord,
  type TransactionRecord,
} from '@/features/finance/types/finance.types';
import { DomainError } from '@/lib/errors/domain-error';
import { formatPaise, parseRupeesToPaise } from '@/lib/money/inr';

type TransactionFields = Omit<TransactionRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>;

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new DomainError(result.error.issues[0]?.message ?? 'Check the form and try again.');
  }
  return result.data;
}

function parseAmountPaise(input: string, label: string, allowZero: boolean): number {
  const paise = parseRupeesToPaise(input);
  if (paise === null || (!allowZero && paise === 0)) {
    throw new DomainError(`Enter a valid ${label}, for example 1250 or 1250.50.`);
  }
  return paise;
}

async function findOwnedAccount(userId: string, accountId: string): Promise<AccountRecord> {
  const account = await financeRepository.findAccount(userId, accountId);
  if (!account) throw new DomainError('That account was not found.');
  return account;
}

async function findOwnedTransaction(userId: string, transactionId: string): Promise<TransactionRecord> {
  const transaction = await financeRepository.findTransaction(userId, transactionId);
  if (!transaction) throw new DomainError('That transaction was not found.');
  return transaction;
}

async function findOwnedGoal(userId: string, goalId: string): Promise<GoalRecord> {
  const goal = await financeRepository.findGoal(userId, goalId);
  if (!goal) throw new DomainError('That goal was not found.');
  return goal;
}

function balanceOf(account: AccountRecord, transactions: TransactionRecord[]): number {
  return transactions.reduce((balance, transaction) => {
    const isSource = transaction.accountId === account.id;
    const isDestination = transaction.destinationAccountId === account.id;

    if (transaction.type === 'income' && isSource) return balance + transaction.amountPaise;
    if (transaction.type === 'expense' && isSource) return balance - transaction.amountPaise;
    if (transaction.type === 'transfer' && isSource) return balance - transaction.amountPaise;
    if (transaction.type === 'transfer' && isDestination) return balance + transaction.amountPaise;
    return balance;
  }, account.openingBalancePaise);
}

export async function getAccountBalanceAtDate(userId: string, accountId: string, date: string): Promise<number> {
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new DomainError('Choose a valid statement date.');
  }
  const account = await findOwnedAccount(userId, accountId);
  const transactions = (await financeRepository.listTransactions(userId)).filter(
    (transaction) => transaction.occurredOn <= date,
  );
  return balanceOf(account, transactions);
}

function validateTransactionFields(
  input: unknown,
  accountsById: Map<string, AccountRecord>,
): TransactionFields {
  const data = validate(transactionInputSchema, input);
  const amountPaise = parseAmountPaise(data.amount, 'amount', false);
  const account = accountsById.get(data.accountId);
  if (!account) throw new DomainError('That account was not found.');

  if (data.type === 'transfer') {
    if (!data.destinationAccountId) throw new DomainError('Choose the account the money moved to.');
    if (data.destinationAccountId === account.id) {
      throw new DomainError('Choose two different accounts for a transfer.');
    }
    if (!accountsById.has(data.destinationAccountId)) throw new DomainError('That account was not found.');
    return {
      type: 'transfer',
      amountPaise,
      occurredOn: data.occurredOn,
      category: TRANSFER_CATEGORY,
      accountId: account.id,
      destinationAccountId: data.destinationAccountId,
      paymentMethod: data.paymentMethod,
      description: data.description,
    };
  }

  const allowedCategories: readonly string[] = data.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!allowedCategories.includes(data.category)) {
    throw new DomainError('Choose a category for this type.');
  }

  return {
    type: data.type,
    amountPaise,
    occurredOn: data.occurredOn,
    category: data.category,
    accountId: account.id,
    destinationAccountId: null,
    paymentMethod: data.paymentMethod,
    description: data.description,
  };
}

async function normaliseTransaction(userId: string, input: unknown): Promise<TransactionFields> {
  const accounts = await financeRepository.listAccounts(userId);
  return validateTransactionFields(input, new Map(accounts.map((account) => [account.id, account])));
}

export async function listAccounts(userId: string): Promise<AccountWithBalance[]> {
  const [accounts, transactions] = await Promise.all([
    financeRepository.listAccounts(userId),
    financeRepository.listTransactions(userId),
  ]);

  return accounts
    .map((account) => ({ ...account, balancePaise: balanceOf(account, transactions) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function listTransactions(userId: string, filters: TransactionFilters): Promise<TransactionRecord[]> {
  const search = filters.query.toLocaleLowerCase();
  const transactions = (await financeRepository.listTransactions(userId))
    .filter((transaction) => transaction.occurredOn >= filters.startDate && transaction.occurredOn <= filters.endDate)
    .filter((transaction) => filters.type === 'all' || transaction.type === filters.type)
    .filter((transaction) => filters.category === 'all' || transaction.category === filters.category)
    .filter(
      (transaction) =>
        filters.accountId === 'all' ||
        transaction.accountId === filters.accountId ||
        transaction.destinationAccountId === filters.accountId,
    )
    .filter(
      (transaction) =>
        !search ||
        [transaction.description, transaction.category, transaction.type]
          .some((value) => value.toLocaleLowerCase().includes(search)),
    );

  return transactions.sort((a, b) => {
    if (filters.sort === 'amount-desc') return b.amountPaise - a.amountPaise;
    if (filters.sort === 'amount-asc') return a.amountPaise - b.amountPaise;
    const dateOrder = a.occurredOn.localeCompare(b.occurredOn) || a.createdAt.getTime() - b.createdAt.getTime();
    return filters.sort === 'date-asc' ? dateOrder : -dateOrder;
  });
}

export async function listAllTransactions(userId: string): Promise<TransactionRecord[]> {
  return financeRepository.listTransactions(userId);
}

export async function listRecentTransactions(userId: string, limit = 5): Promise<TransactionRecord[]> {
  return (await financeRepository.listTransactions(userId))
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, limit);
}

export async function getExpenseCategoryTotals(
  userId: string,
  month: string,
): Promise<{ category: string; amountPaise: number }[]> {
  const totals = new Map<string, number>();
  for (const transaction of await financeRepository.listTransactions(userId)) {
    if (transaction.type !== 'expense' || !transaction.occurredOn.startsWith(month)) continue;
    totals.set(transaction.category, (totals.get(transaction.category) ?? 0) + transaction.amountPaise);
  }
  return [...totals]
    .map(([category, amountPaise]) => ({ category, amountPaise }))
    .sort((a, b) => b.amountPaise - a.amountPaise);
}

export async function listTransactionImports(userId: string): Promise<TransactionImportRecord[]> {
  return (await financeRepository.listImports(userId))
    .sort((a, b) => b.importedAt.getTime() - a.importedAt.getTime());
}

export type TransactionCsvPreview = {
  line: number;
  date: string;
  type: string;
  amount: string;
  account: string;
  category: string;
  description: string;
  valid: boolean;
  duplicate: boolean;
  error?: string;
};

type ParsedImportRow = {
  line: number;
  fields: TransactionFields;
  duplicate: boolean;
};

async function parseTransactionCsv(
  userId: string,
  csvText: string,
): Promise<{ parsed: ParsedImportRow[]; preview: TransactionCsvPreview[] }> {
  if (csvText.length > 500_000) throw new DomainError('Keep CSV files under 500 KB.');
  const rows = parseCsv(csvText);
  if (rows.length < 2) throw new DomainError('The CSV needs a header row and at least one transaction.');
  if (rows.length > 1001) throw new DomainError('Import no more than 1,000 transactions per CSV.');

  const headerRow = rows[0];
  if (!headerRow) throw new DomainError('The CSV header row is missing.');
  const headers = headerRow.map((header, index) => (index === 0 ? header.replace(/^\uFEFF/, '') : header).trim().toLowerCase());
  const requiredHeaders = ['date', 'type', 'amount', 'category', 'account'];
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length) throw new DomainError(`Missing CSV columns: ${missingHeaders.join(', ')}.`);

  const index = (name: string) => headers.indexOf(name);
  const [userAccounts, userTransactions] = await Promise.all([
    financeRepository.listAccounts(userId),
    financeRepository.listTransactions(userId),
  ]);
  const accountsById = new Map(userAccounts.map((account) => [account.id, account]));
  const parsed: ParsedImportRow[] = [];
  const preview: TransactionCsvPreview[] = [];

  for (const [rowIndex, row] of rows.slice(1).entries()) {
    if (row.every((value) => value.trim() === '')) continue;
    const line = rowIndex + 2;
    try {
      const accountName = row[index('account')]?.trim();
      const matches = userAccounts.filter((account) => account.name.toLocaleLowerCase() === accountName?.toLocaleLowerCase());
      if (matches.length !== 1) {
        throw new DomainError(matches.length ? `Account "${accountName}" is ambiguous.` : `Account "${accountName}" was not found.`);
      }
      const account = matches[0];
      if (!account) throw new DomainError('Choose an account that belongs to you.');

      const destinationName = index('destinationaccount') >= 0 ? row[index('destinationaccount')]?.trim() : '';
      const destinationMatches = destinationName
        ? userAccounts.filter((candidate) => candidate.name.toLocaleLowerCase() === destinationName.toLocaleLowerCase())
        : [];
      if (destinationName && destinationMatches.length !== 1) {
        throw new DomainError(
          destinationMatches.length
            ? `Destination account "${destinationName}" is ambiguous.`
            : `Destination account "${destinationName}" was not found.`,
        );
      }
      const destination = destinationMatches[0];

      const fields = validateTransactionFields(
        {
          type: row[index('type')]?.trim().toLowerCase(),
          amount: row[index('amount')]?.trim(),
          occurredOn: row[index('date')]?.trim(),
          category: row[index('category')]?.trim(),
          accountId: account.id,
          destinationAccountId: destination?.id ?? '',
          paymentMethod: index('paymentmethod') >= 0 ? row[index('paymentmethod')]?.trim().toLowerCase() || 'other' : 'other',
          description: index('description') >= 0 ? row[index('description')]?.trim() ?? '' : '',
        },
        accountsById,
      );
      const duplicate =
        userTransactions.some(
          (transaction) =>
            transaction.type === fields.type &&
            transaction.occurredOn === fields.occurredOn &&
            transaction.amountPaise === fields.amountPaise &&
            transaction.accountId === fields.accountId &&
            transaction.destinationAccountId === fields.destinationAccountId &&
            transaction.category === fields.category,
        ) ||
        parsed.some(
          ({ fields: existing }) =>
            existing.type === fields.type &&
            existing.occurredOn === fields.occurredOn &&
            existing.amountPaise === fields.amountPaise &&
            existing.accountId === fields.accountId &&
            existing.destinationAccountId === fields.destinationAccountId &&
            existing.category === fields.category,
        );
      parsed.push({ line, fields, duplicate });
      preview.push({
        line,
        date: fields.occurredOn,
        type: fields.type,
        amount: row[index('amount')]?.trim() ?? '',
        account: account.name,
        category: fields.category,
        description: fields.description || fields.category,
        valid: true,
        duplicate,
      });
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      preview.push({
        line,
        date: row[index('date')]?.trim() ?? '',
        type: row[index('type')]?.trim() ?? '',
        amount: row[index('amount')]?.trim() ?? '',
        account: row[index('account')]?.trim() ?? '',
        category: row[index('category')]?.trim() ?? '',
        description: row[index('description')]?.trim() || 'Transaction row',
        valid: false,
        duplicate: false,
        error: error.message,
      });
    }
  }

  return { parsed, preview };
}

export async function previewTransactionCsv(userId: string, csvText: string): Promise<TransactionCsvPreview[]> {
  return (await parseTransactionCsv(userId, csvText)).preview;
}

export async function importTransactionCsv(
  userId: string,
  fileName: string,
  csvText: string,
  selectedLines?: number[],
): Promise<TransactionImportRecord> {
  const { parsed, preview } = await parseTransactionCsv(userId, csvText);
  const selection = selectedLines ? new Set(selectedLines) : null;
  const importable = parsed.filter(({ line, duplicate }) => (selection ? selection.has(line) : !duplicate));
  if (importable.length === 0) {
    throw new DomainError(
      preview.some((row) => row.valid)
        ? 'Select at least one valid row to import.'
        : 'No valid transaction rows were found. Fix the file and try again.',
    );
  }
  const now = new Date();
  const importId = randomUUID();
  await financeRepository.insertTransactions(
    importable.map(({ fields }) => ({
      id: randomUUID(),
      userId,
      ...fields,
      importBatchId: importId,
      createdAt: now,
      updatedAt: now,
    })),
  );
  const importedLines = new Set(importable.map((row) => row.line));
  const importRecord: TransactionImportRecord = {
    id: importId,
    userId,
    fileName: fileName.slice(0, 120),
    importedAt: now,
    rowsImported: importable.length,
    rowsSkipped: preview.filter((row) => !importedLines.has(row.line)).length,
    duplicatesSkipped: parsed.filter(({ line, duplicate }) => duplicate && !importedLines.has(line)).length,
  };
  await financeRepository.insertImport(importRecord);
  return importRecord;
}

export async function deleteTransactionImport(userId: string, importId: string): Promise<void> {
  const importRecord = await financeRepository.findImport(userId, importId);
  if (!importRecord) throw new DomainError('That import was not found.');
  await financeRepository.deleteTransactionsByBatch(userId, importId);
  await financeRepository.deleteImport(userId, importRecord.id);
}

function summarizeMonth(transactions: TransactionRecord[], month: string) {
  const counted = transactions.filter(
    (transaction) => transaction.occurredOn.startsWith(month) && transaction.type !== 'transfer',
  );
  const incomePaise = counted
    .filter((transaction) => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amountPaise, 0);
  const expensePaise = counted
    .filter((transaction) => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amountPaise, 0);
  return { incomePaise, expensePaise, netPaise: incomePaise - expensePaise };
}

/** Transfers move money between accounts, so they are excluded from income and spending. */
export async function getMonthSummary(userId: string, month: string) {
  return summarizeMonth(await financeRepository.listTransactions(userId), month);
}

export async function getRecentMonthSummaries(userId: string, endMonth: string) {
  const transactions = await financeRepository.listTransactions(userId);
  const [yearText = '', monthText = ''] = endMonth.split('-');
  const end = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, 1));

  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 5 + index, 1));
    const month = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    return { month, ...summarizeMonth(transactions, month) };
  });
}

export async function getPreviousMonthSummary(userId: string, month: string) {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const previousMonth = new Date(year, monthNumber - 2, 1);
  const key = `${previousMonth.getFullYear()}-${String(previousMonth.getMonth() + 1).padStart(2, '0')}`;
  return getMonthSummary(userId, key);
}

export async function listGoals(userId: string): Promise<GoalRecord[]> {
  return financeRepository.listGoals(userId);
}

export async function createAccount(userId: string, input: unknown): Promise<void> {
  const data = validate(accountInputSchema, input);
  const openingBalancePaise =
    data.openingBalance === '' ? 0 : parseAmountPaise(data.openingBalance, 'opening balance', true);
  const now = new Date();

  await financeRepository.insertAccount({
    id: randomUUID(),
    userId,
    name: data.name,
    kind: data.kind,
    openingBalancePaise,
    createdAt: now,
    updatedAt: now,
  });
}

export async function updateAccount(userId: string, accountId: string, input: unknown): Promise<void> {
  await findOwnedAccount(userId, accountId);
  const data = validate(accountInputSchema, input);
  const openingBalancePaise =
    data.openingBalance === '' ? 0 : parseAmountPaise(data.openingBalance, 'opening balance', true);

  await financeRepository.updateAccount(userId, accountId, {
    name: data.name,
    kind: data.kind,
    openingBalancePaise,
    updatedAt: new Date(),
  });
}

export async function deleteAccount(userId: string, accountId: string): Promise<void> {
  const account = await findOwnedAccount(userId, accountId);
  if (await financeRepository.hasTransactionsForAccount(userId, accountId)) {
    throw new DomainError('This account has transactions. Delete them first, then try again.');
  }
  await financeRepository.deleteAccount(userId, account.id);
}

export async function createTransaction(userId: string, input: unknown): Promise<void> {
  const fields = await normaliseTransaction(userId, input);
  const now = new Date();
  await financeRepository.insertTransaction({ id: randomUUID(), userId, ...fields, createdAt: now, updatedAt: now });
}

export async function updateTransaction(userId: string, transactionId: string, input: unknown): Promise<void> {
  await findOwnedTransaction(userId, transactionId);
  const fields = await normaliseTransaction(userId, input);
  await financeRepository.updateTransaction(userId, transactionId, { ...fields, updatedAt: new Date() });
}

export async function deleteTransaction(userId: string, transactionId: string): Promise<void> {
  const transaction = await findOwnedTransaction(userId, transactionId);
  await financeRepository.deleteTransaction(userId, transaction.id);
}

export async function createGoal(userId: string, input: unknown): Promise<void> {
  const data = validate(goalInputSchema, input);
  const targetPaise = parseAmountPaise(data.target, 'target', false);
  const now = new Date();

  await financeRepository.insertGoal({
    id: randomUUID(),
    userId,
    name: data.name,
    targetPaise,
    allocatedPaise: 0,
    targetDate: data.targetDate === '' ? null : data.targetDate,
    contributions: [],
    createdAt: now,
    updatedAt: now,
  });
}

export async function updateGoal(userId: string, goalId: string, input: unknown): Promise<void> {
  const goal = await findOwnedGoal(userId, goalId);
  const data = validate(goalInputSchema, input);
  const targetPaise = parseAmountPaise(data.target, 'target', false);

  if (targetPaise < goal.allocatedPaise) {
    throw new DomainError(
      `The target cannot be less than the ${formatPaise(goal.allocatedPaise)} already saved.`,
    );
  }

  await financeRepository.updateGoal(userId, goalId, {
    name: data.name,
    targetPaise,
    targetDate: data.targetDate === '' ? null : data.targetDate,
    updatedAt: new Date(),
  });
}

export async function addToGoal(userId: string, goalId: string, input: unknown): Promise<void> {
  const data = validate(goalSavingsSchema, input);
  const amountPaise = parseAmountPaise(data.amount, 'amount', false);
  const goal = await findOwnedGoal(userId, goalId);
  const remainingPaise = goal.targetPaise - goal.allocatedPaise;

  if (amountPaise > remainingPaise) {
    throw new DomainError(`That is more than the ${formatPaise(remainingPaise)} still needed for this goal.`);
  }

  const now = new Date();
  const contributions = [
    ...(goal.contributions ?? []),
    { id: randomUUID(), amountPaise, note: data.note?.trim() ?? '', addedAt: now },
  ];
  await financeRepository.updateGoal(userId, goalId, {
    allocatedPaise: goal.allocatedPaise + amountPaise,
    contributions,
    updatedAt: now,
  });
}

export async function deleteGoal(userId: string, goalId: string): Promise<void> {
  const goal = await findOwnedGoal(userId, goalId);
  await financeRepository.deleteGoal(userId, goal.id);
}
