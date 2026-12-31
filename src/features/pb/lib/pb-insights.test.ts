import { describe, expect, it } from 'vitest';
import { analyzeStatements, monthSummary, priorMonth } from './pb-insights';
import { parsePdfStatementText } from './pb-parser';

const rows = parsePdfStatementText([
  '02/12/2025 Gym 100.00 900.00 DR',
  '02/01/2026 Gym 100.00 800.00 DR',
  '03/01/2026 Salary 5000.00 5800.00 CR',
  '04/01/2026 Refund 50.25 5850.25 CR',
  '05/01/2026 Self transfer 1000.00 4850.25 DR',
  '06/01/2026 Own account 300.00 5150.25 CR',
  '07/01/2026 Cafe 30.25 5120.00 DR',
  '08/01/2026 Metro 20.00 5100.00 DR',
  '09/01/2026 Dentist 400.00 4700.00 DR',
].join('\n'), 'demo.pdf');

describe('monthly insights', () => {
  it('separates gross transfers and refunds from income and spending in paise', () => {
    const analysis = analyzeStatements(rows, new Map());
    expect(analysis.months).toEqual(['2026-01', '2025-12']);
    expect(priorMonth('2026-01')).toBe('2025-12');
    expect(monthSummary(analysis, '2026-01').totals).toEqual({
      Income: 500000, Transfers: 130000, Refunds: 5025, Spending: 55025,
    });
    expect(monthSummary(analysis, '2025-11').entries).toEqual([]);
  });

  it('identifies likely recurring charges across years and large outliers', () => {
    const { transactions } = analyzeStatements([...rows].reverse(), new Map());
    expect(transactions.filter(t => t.recurring).map(t => t.row.particulars)).toEqual(['Gym', 'Gym']);
    expect(transactions.filter(t => t.unusual).map(t => t.row.particulars)).toEqual(['Dentist']);
    expect(analyzeStatements(rows.slice(1), new Map()).transactions.some(t => t.unusual || t.recurring)).toBe(false);
  });

  it('applies direction-specific rules to normalized merchants without changing source records', () => {
    const samples = [
      { ...rows[0]!, particulars: 'GYM/12345678' },
      { ...rows[2]!, particulars: 'Gym-22222222' },
    ];
    const analysis = analyzeStatements(samples, new Map([['Out · gym', 'Transfers']]));
    expect(analysis.transactions.map(t => t.kind)).toEqual(['Transfers', 'Income']);
    expect(analyzeStatements(samples, new Map()).transactions[0]?.kind).toBe('Spending');
    expect(samples[0]?.particulars).toBe('GYM/12345678');
  });

  it('suppresses repeated daily purchases and missed months as recurring charges', () => {
    const repeated = [...rows, { ...rows[1]!, date: '2026-01-03' }, { ...rows[1]!, date: '2026-03-02' }];
    expect(analyzeStatements(repeated, new Map()).transactions.some(t => t.recurring)).toBe(false);
  });
});
