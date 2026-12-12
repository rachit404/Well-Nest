import { monthKey } from '@/lib/time/zoned-date';
import { TRANSACTION_TYPES, type TransactionType } from '@/features/finance/types/finance.types';

export type TransactionFilters = {
  /** YYYY-MM */
  month: string;
  type: TransactionType | 'all';
  accountId: string;
};

type SearchParams = Record<string, string | string[] | undefined>;

const MONTH_PATTERN = /^\d{4}-\d{2}$/;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseTransactionFilters(params: SearchParams, today: string): TransactionFilters {
  const month = firstValue(params.month);
  const type = firstValue(params.type);
  const accountId = firstValue(params.account);

  return {
    month: month && MONTH_PATTERN.test(month) ? month : monthKey(today),
    type: (TRANSACTION_TYPES as readonly string[]).includes(type ?? '') ? (type as TransactionType) : 'all',
    accountId: accountId && accountId.length <= 64 ? accountId : 'all',
  };
}
