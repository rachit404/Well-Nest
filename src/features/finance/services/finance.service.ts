import 'server-only';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { DomainError } from '@/lib/errors/domain-error';
import { formatPaise, parseRupeesToPaise } from '@/lib/money/inr';
import { getPlaceholderStore } from '@/lib/placeholder/store';
import type { TransactionFilters } from '@/features/finance/lib/filters';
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
import { parseCsv } from '@/features/finance/lib/csv';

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

function findOwnedAccount(userId: string, accountId: string): AccountRecord {
  const account = getPlaceholderStore().accounts.find(
    (candidate) => candidate.id === accountId && candidate.userId === userId,
  );
  if (!account) throw new DomainError('That account was not found.');
  return account;
}

function findOwnedTransaction(userId: string, transactionId: string): TransactionRecord {
  const transaction = getPlaceholderStore().transactions.find(
    (candidate) => candidate.id === transactionId && candidate.userId === userId,
  );
  if (!transaction) throw new DomainError('That transaction was not found.');
  return transaction;
}

function findOwnedGoal(userId: string, goalId: string): GoalRecord {
  const goal = getPlaceholderStore().goals.find((candidate) => candidate.id === goalId && candidate.userId === userId);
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

export function getAccountBalanceAtDate(userId: string, accountId: string, date: string): number {
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new DomainError('Choose a valid statement date.');
  }
  const account = findOwnedAccount(userId, accountId);
  const transactions = getPlaceholderStore().transactions.filter(
    (transaction) => transaction.userId === userId && transaction.occurredOn <= date,
  );
  return balanceOf(account, transactions);
}

function normaliseTransaction(userId: string, input: unknown): TransactionFields {
  const data = validate(transactionInputSchema, input);
  const amountPaise = parseAmountPaise(data.amount, 'amount', false);
  const account = findOwnedAccount(userId, data.accountId);

  if (data.type === 'transfer') {
    if (!data.destinationAccountId) throw new DomainError('Choose the account the money moved to.');
    if (data.destinationAccountId === account.id) {
      throw new DomainError('Choose two different accounts for a transfer.');
    }
    findOwnedAccount(userId, data.destinationAccountId);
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

export function listAccounts(userId: string): AccountWithBalance[] {
  const { accounts, transactions } = getPlaceholderStore();
  const userTransactions = transactions.filter((transaction) => transaction.userId === userId);

  return accounts
    .filter((account) => account.userId === userId)
    .map((account) => ({ ...account, balancePaise: balanceOf(account, userTransactions) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function listTransactions(userId: string, filters: TransactionFilters): TransactionRecord[] {
  const search = filters.query.toLocaleLowerCase();
  const transactions = getPlaceholderStore()
    .transactions.filter(
      (transaction) =>
        transaction.userId === userId &&
        transaction.occurredOn >= filters.startDate &&
        transaction.occurredOn <= filters.endDate,
    )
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

export function listRecentTransactions(userId: string, limit = 5): TransactionRecord[] {
  return getPlaceholderStore()
    .transactions.filter((transaction) => transaction.userId === userId)
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, limit);
}

export function getExpenseCategoryTotals(userId: string, month: string): { category: string; amountPaise: number }[] {
  const totals = new Map<string, number>();
  for (const transaction of getPlaceholderStore().transactions) {
    if (transaction.userId !== userId || transaction.type !== 'expense' || !transaction.occurredOn.startsWith(month)) {
      continue;
    }
    totals.set(transaction.category, (totals.get(transaction.category) ?? 0) + transaction.amountPaise);
  }
  return [...totals].map(([category, amountPaise]) => ({ category, amountPaise })).sort((a, b) => b.amountPaise - a.amountPaise);
}

export function listTransactionImports(userId: string): TransactionImportRecord[] {
  return getPlaceholderStore()
    .transactionImports.filter((record) => record.userId === userId)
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

function parseTransactionCsv(userId: string, csvText: string): { parsed: ParsedImportRow[]; preview: TransactionCsvPreview[] } {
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
  const store = getPlaceholderStore();
  const userAccounts = store.accounts.filter((account) => account.userId === userId);
  const userTransactions = store.transactions.filter((transaction) => transaction.userId === userId);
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
        ? userAccounts.filter((account) => account.name.toLocaleLowerCase() === destinationName.toLocaleLowerCase())
        : [];
      if (destinationName && destinationMatches.length !== 1) {
        throw new DomainError(
          destinationMatches.length
            ? `Destination account "${destinationName}" is ambiguous.`
            : `Destination account "${destinationName}" was not found.`,
        );
      }
      const destination = destinationMatches[0];

      const fields = normaliseTransaction(userId, {
        type: row[index('type')]?.trim().toLowerCase(),
        amount: row[index('amount')]?.trim(),
        occurredOn: row[index('date')]?.trim(),
        category: row[index('category')]?.trim(),
        accountId: account.id,
        destinationAccountId: destination?.id ?? '',
        paymentMethod: index('paymentmethod') >= 0 ? row[index('paymentmethod')]?.trim().toLowerCase() || 'other' : 'other',
        description: index('description') >= 0 ? row[index('description')]?.trim() ?? '' : '',
      });
      const duplicate = userTransactions.some(
        (transaction) =>
          transaction.type === fields.type &&
          transaction.occurredOn === fields.occurredOn &&
          transaction.amountPaise === fields.amountPaise &&
          transaction.accountId === fields.accountId &&
          transaction.destinationAccountId === fields.destinationAccountId &&
          transaction.category === fields.category,
      ) || parsed.some(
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

export function previewTransactionCsv(userId: string, csvText: string): TransactionCsvPreview[] {
  return parseTransactionCsv(userId, csvText).preview;
}

export function importTransactionCsv(userId: string, fileName: string, csvText: string): TransactionImportRecord {
  const { parsed, preview } = parseTransactionCsv(userId, csvText);
  const store = getPlaceholderStore();
  const importable = parsed.filter(({ duplicate }) => !duplicate);
  if (importable.length === 0 && !preview.some((row) => row.valid)) {
    throw new DomainError('No valid transaction rows were found. Fix the CSV and try again.');
  }
  const now = new Date();
  const importId = randomUUID();
  for (const { fields } of importable) {
    store.transactions.push({
      id: randomUUID(),
      userId,
      ...fields,
      importBatchId: importId,
      createdAt: now,
      updatedAt: now,
    });
  }
  const importRecord: TransactionImportRecord = {
    id: importId,
    userId,
    fileName: fileName.slice(0, 120),
    importedAt: now,
    rowsImported: importable.length,
    rowsSkipped: preview.filter((row) => !row.valid || row.duplicate).length,
    duplicatesSkipped: parsed.filter(({ duplicate }) => duplicate).length,
  };
  store.transactionImports.push(importRecord);
  return importRecord;
}

export function deleteTransactionImport(userId: string, importId: string): void {
  const store = getPlaceholderStore();
  const importRecord = store.transactionImports.find((record) => record.id === importId && record.userId === userId);
  if (!importRecord) throw new DomainError('That import was not found.');
  store.transactions = store.transactions.filter(
    (transaction) => transaction.userId !== userId || transaction.importBatchId !== importId,
  );
  store.transactionImports = store.transactionImports.filter((record) => record.id !== importRecord.id);
}

/** Transfers move money between accounts, so they are excluded from income and spending. */
export function getMonthSummary(userId: string, month: string) {
  const countedTransactions = getPlaceholderStore().transactions.filter(
    (transaction) =>
      transaction.userId === userId && transaction.occurredOn.startsWith(month) && transaction.type !== 'transfer',
  );
  const incomePaise = countedTransactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amountPaise, 0);
  const expensePaise = countedTransactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amountPaise, 0);

  return { incomePaise, expensePaise, netPaise: incomePaise - expensePaise };
}

export function getRecentMonthSummaries(userId: string, endMonth: string) {
  const [yearText = '', monthText = ''] = endMonth.split('-');
  const end = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, 1));

  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 5 + index, 1));
    const month = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    return { month, ...getMonthSummary(userId, month) };
  });
}

export function getPreviousMonthSummary(userId: string, month: string) {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const previousMonth = new Date(year, monthNumber - 2, 1);
  const key = `${previousMonth.getFullYear()}-${String(previousMonth.getMonth() + 1).padStart(2, '0')}`;
  return getMonthSummary(userId, key);
}

export function listGoals(userId: string): GoalRecord[] {
  return getPlaceholderStore().goals.filter((goal) => goal.userId === userId);
}

export function createAccount(userId: string, input: unknown): void {
  const data = validate(accountInputSchema, input);
  const openingBalancePaise =
    data.openingBalance === '' ? 0 : parseAmountPaise(data.openingBalance, 'opening balance', true);
  const now = new Date();

  getPlaceholderStore().accounts.push({
    id: randomUUID(),
    userId,
    name: data.name,
    kind: data.kind,
    openingBalancePaise,
    createdAt: now,
    updatedAt: now,
  });
}

export function deleteAccount(userId: string, accountId: string): void {
  const store = getPlaceholderStore();
  const account = findOwnedAccount(userId, accountId);
  const isUsed = store.transactions.some(
    (transaction) =>
      transaction.userId === userId &&
      (transaction.accountId === accountId || transaction.destinationAccountId === accountId),
  );
  if (isUsed) throw new DomainError('This account has transactions. Delete them first, then try again.');

  store.accounts = store.accounts.filter((candidate) => candidate.id !== account.id);
}

export function createTransaction(userId: string, input: unknown): void {
  const fields = normaliseTransaction(userId, input);
  const now = new Date();

  getPlaceholderStore().transactions.push({ id: randomUUID(), userId, ...fields, createdAt: now, updatedAt: now });
}

export function updateTransaction(userId: string, transactionId: string, input: unknown): void {
  const existing = findOwnedTransaction(userId, transactionId);
  const fields = normaliseTransaction(userId, input);

  Object.assign(existing, fields, { updatedAt: new Date() });
}

export function deleteTransaction(userId: string, transactionId: string): void {
  const store = getPlaceholderStore();
  const transaction = findOwnedTransaction(userId, transactionId);

  store.transactions = store.transactions.filter((candidate) => candidate.id !== transaction.id);
}

export function createGoal(userId: string, input: unknown): void {
  const data = validate(goalInputSchema, input);
  const targetPaise = parseAmountPaise(data.target, 'target', false);
  const now = new Date();

  getPlaceholderStore().goals.push({
    id: randomUUID(),
    userId,
    name: data.name,
    targetPaise,
    allocatedPaise: 0,
    targetDate: data.targetDate === '' ? null : data.targetDate,
    createdAt: now,
    updatedAt: now,
  });
}

export function addToGoal(userId: string, goalId: string, input: unknown): void {
  const data = validate(goalSavingsSchema, input);
  const amountPaise = parseAmountPaise(data.amount, 'amount', false);
  const goal = findOwnedGoal(userId, goalId);
  const remainingPaise = goal.targetPaise - goal.allocatedPaise;

  if (amountPaise > remainingPaise) {
    throw new DomainError(`That is more than the ${formatPaise(remainingPaise)} still needed for this goal.`);
  }

  goal.allocatedPaise += amountPaise;
  goal.updatedAt = new Date();
}

export function deleteGoal(userId: string, goalId: string): void {
  const store = getPlaceholderStore();
  const goal = findOwnedGoal(userId, goalId);

  store.goals = store.goals.filter((candidate) => candidate.id !== goal.id);
}
