import { describe, expect, it } from 'vitest';
import { checkStatements, correctRow, type LocalRow } from './pb-checks';
import { parsePdfStatementText } from './pb-parser';
import { pbWorkbook } from './pb-export';

const rows: LocalRow[] = parsePdfStatementText([
  '01/01/2026 Salary CR 12000.00 13000.00',
  '02/01/2026 Cafe DR 200.75 12799.25',
  '03/01/2026 Metro DR 30.25 12769.00',
].join('\n'), 'demo.pdf').map(row => ({ ...row, category: 'Other', fileId: 1 }));

describe('statement checks', () => {
  it('reconciles oldest and newest first and detects one paisa', () => {
    expect(checkStatements(rows).size).toBe(0);
    const backwards = [...rows].reverse();
    expect(checkStatements(backwards).size).toBe(0);
    const bad = { ...rows[2]!, balance: 12768.99 };
    expect(checkStatements([bad, rows[1]!]).get(bad)).toEqual(['Expected balance ₹12,769.00']);
  });

  it('keeps same-named files separate, flags both copies, and respects exclusions', () => {
    const again = { ...rows[1]!, fileId: 2, balance: 77 };
    const flagged = checkStatements([...rows, again]);
    expect(flagged.get(rows[1]!)).toEqual(['Possible duplicate']);
    expect(flagged.get(again)).toEqual(['Possible duplicate']);
    expect(checkStatements([...rows, { ...again, excluded: true }]).size).toBe(0);
  });

  it('uses corrected amounts and direction for both reconciliation and export', () => {
    const edit = correctRow(rows[1]!, rows[1]!.date, 'Refund', 'CR', 0.1, 13000.1);
    expect(checkStatements([rows[0]!, edit]).size).toBe(0);
    expect(edit).toMatchObject({ withdrawals: 0, deposits: 0.1, amount: 0.1, netAmount: 0.1 });
    const { sheet } = pbWorkbook([edit]);
    expect(sheet.F2.v).toBe(0.1);
    expect(sheet.G2.v).toBe('CR');
  });

  it('distinguishes zero and negative balances from missing amounts and balances', () => {
    const values = parsePdfStatementText('01/01/2026 Cafe DR 2.50 0.00\n02/01/2026 Rent DR 1.25 -1.25\n03/01/2026 Taxi DR 2.00', 'a.pdf');
    expect(values.map(row => row.balance)).toEqual([0, -1.25, 0]);
    const missing = { ...rows[0]!, ...values[2]!, amount: 0, withdrawals: 0 };
    expect(checkStatements([missing]).get(missing)).toEqual(['Missing balance', 'Missing amount']);
    expect(pbWorkbook([missing]).sheet.H2?.v).toBeFalsy();
  });
});
