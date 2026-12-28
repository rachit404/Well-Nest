import { describe, expect, it } from 'vitest';
import {
  aggregatePbChartEntries,
  filterPbChartEntries,
  splitPbChartLineSegments,
} from '@/features/pb/lib/pb-chart';
import type { PbEntryRecord } from '@/features/pb/types/pb.types';

function entry(date: string, deposits: number, withdrawals: number, balance: number): PbEntryRecord {
  return {
    id: date,
    userId: 'user',
    accountId: 'account',
    date,
    chequeNo: '',
    bankName: 'Bank',
    particulars: '',
    withdrawals,
    deposits,
    drCr: deposits > 0 ? 'CR' : 'DR',
    balance,
    amount: deposits || withdrawals,
    tds: 0,
    netAmount: deposits || withdrawals,
    sourceFileName: null,
    sourcePage: null,
    duplicateKey: date,
    isOverlap: false,
    createdAt: new Date(`${date}T00:00:00`),
    updatedAt: new Date(`${date}T00:00:00`),
  };
}

describe('PassBook chart data', () => {
  const entries = [
    entry('2025-03-03', 100, 20, 1080),
    entry('2025-03-05', 50, 10, 1120),
    entry('2025-03-10', 0, 40, 1080),
    entry('2025-03-30', 200, 0, 1280),
  ];

  it('aggregates deposits and withdrawals by week and keeps the latest balance', () => {
    const points = aggregatePbChartEntries(entries, 'week');

    expect(points).toHaveLength(3);
    expect(points[0]).toMatchObject({
      key: '2025-03-03',
      deposits: 150,
      withdrawals: 30,
      balance: 1120,
    });
  });

  it('aggregates monthly and yearly totals', () => {
    expect(aggregatePbChartEntries(entries, 'month')[0]).toMatchObject({
      deposits: 350,
      withdrawals: 70,
      balance: 1280,
    });
    expect(aggregatePbChartEntries(entries, 'year')).toHaveLength(1);
  });

  it('filters a date window relative to the latest transaction', () => {
    expect(filterPbChartEntries(entries, '7d').map(({ date }) => date)).toEqual(['2025-03-30']);
    expect(filterPbChartEntries(entries, 'all')).toHaveLength(entries.length);
  });

  it('includes whole calendar months in the 12-month window', () => {
    const monthlyEntries = [
      entry('2024-03-31', 1, 0, 1),
      entry('2024-04-01', 2, 0, 3),
      entry('2025-03-30', 3, 0, 6),
    ];

    expect(filterPbChartEntries(monthlyEntries, '12m').map(({ date }) => date)).toEqual([
      '2024-04-01',
      '2025-03-30',
    ]);
  });

  it('splits the net-flow line where it crosses zero', () => {
    expect(splitPbChartLineSegments([
      { x: 0, y: 30, net: 10 },
      { x: 10, y: 50, net: -10 },
    ])).toEqual([
      { key: '1-from', positive: true, x1: 0, y1: 30, x2: 5, y2: 40 },
      { key: '1-to', positive: false, x1: 5, y1: 40, x2: 10, y2: 50 },
    ]);
  });
});
