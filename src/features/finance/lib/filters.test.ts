import { describe, expect, it } from 'vitest';
import { parseTransactionFilters } from '@/features/finance/lib/filters';

describe('parseTransactionFilters', () => {
  it('keeps bounded search and supported filters', () => {
    expect(parseTransactionFilters({
      month: '2026-08',
      from: '2026-08-03',
      to: '2026-08-20',
      type: 'expense',
      account: 'account-1',
      category: 'Food',
      q: '  lunch  ',
      sort: 'amount-desc',
    }, '2026-12-13')).toEqual({
      month: '2026-08',
      startDate: '2026-08-03',
      endDate: '2026-08-20',
      type: 'expense',
      accountId: 'account-1',
      category: 'Food',
      query: 'lunch',
      sort: 'amount-desc',
    });
  });

  it('falls back for malformed month and unsupported filters', () => {
    expect(parseTransactionFilters({ month: '2026-99', sort: 'random' }, '2026-12-13')).toMatchObject({
      month: '2026-12',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      type: 'all',
      accountId: 'all',
      category: 'all',
      sort: 'date-desc',
    });
  });
});
