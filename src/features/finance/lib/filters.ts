import { monthKey } from '@/lib/time/zoned-date';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TRANSACTION_TYPES,
  type TransactionType,
} from '@/features/finance/types/finance.types';
import { isValidIsoDate } from '@/lib/time/zoned-date';

export const TRANSACTION_SORTS = ['date-desc', 'date-asc', 'amount-desc', 'amount-asc'] as const;
export type TransactionSort = (typeof TRANSACTION_SORTS)[number];

export type TransactionFilters = {
  /** YYYY-MM */
  month: string;
  startDate: string;
  endDate: string;
  type: TransactionType | 'all';
  accountId: string;
  category: string;
  query: string;
  sort: TransactionSort;
};

type SearchParams = Record<string, string | string[] | undefined>;

const MONTH_PATTERN = /^\d{4}-\d{2}$/;
const CATEGORIES = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseTransactionFilters(params: SearchParams, today: string): TransactionFilters {
  const month = firstValue(params.month);
  const type = firstValue(params.type);
  const accountId = firstValue(params.account);
  const category = firstValue(params.category);
  const query = firstValue(params.q);
  const sort = firstValue(params.sort);
  const monthIsValid = month && MONTH_PATTERN.test(month) && Number(month.slice(5)) >= 1 && Number(month.slice(5)) <= 12;
  const resolvedMonth = monthIsValid ? month : monthKey(today);
  const lastDay = new Date(Date.UTC(Number(resolvedMonth.slice(0, 4)), Number(resolvedMonth.slice(5, 7)), 0))
    .toISOString()
    .slice(0, 10);
  const requestedStartDate = firstValue(params.from);
  const requestedEndDate = firstValue(params.to);
  const startDate = requestedStartDate && isValidIsoDate(requestedStartDate)
    ? requestedStartDate
    : `${resolvedMonth}-01`;
  const endDate = requestedEndDate && isValidIsoDate(requestedEndDate) ? requestedEndDate : lastDay;
  const hasValidRange = startDate <= endDate;

  return {
    month: resolvedMonth,
    startDate: hasValidRange ? startDate : `${resolvedMonth}-01`,
    endDate: hasValidRange ? endDate : lastDay,
    type: (TRANSACTION_TYPES as readonly string[]).includes(type ?? '') ? (type as TransactionType) : 'all',
    accountId: accountId && accountId.length <= 64 ? accountId : 'all',
    category: (CATEGORIES as readonly string[]).includes(category ?? '') ? category! : 'all',
    query: query?.trim().slice(0, 100) ?? '',
    sort: (TRANSACTION_SORTS as readonly string[]).includes(sort ?? '') ? (sort as TransactionSort) : 'date-desc',
  };
}
