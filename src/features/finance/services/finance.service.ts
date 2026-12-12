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
  type TransactionRecord,
} from '@/features/finance/types/finance.types';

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
  return getPlaceholderStore()
    .transactions.filter((transaction) => transaction.userId === userId && transaction.occurredOn.startsWith(filters.month))
    .filter((transaction) => filters.type === 'all' || transaction.type === filters.type)
    .filter(
      (transaction) =>
        filters.accountId === 'all' ||
        transaction.accountId === filters.accountId ||
        transaction.destinationAccountId === filters.accountId,
    )
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || b.createdAt.getTime() - a.createdAt.getTime());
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
