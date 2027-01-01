import { describe, expect, it } from 'vitest';
import { checkStatements, correctRow, postingKey, type LocalRow } from './pb-checks';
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
    const again = { ...rows[1]!, fileId: 2 };
    const flagged = checkStatements([...rows, again]);
    expect(flagged.get(rows[1]!)).toEqual(['Possible duplicate']);
    expect(flagged.get(again)).toEqual(['Possible duplicate']);
    expect(checkStatements([...rows, { ...again, excluded: true }]).size).toBe(0);
  });

  it('keeps repeated transfers with different balances and suggests direction without changing it', () => {
    const first = { ...rows[1]!, balance: 100 };
    const next = { ...first, balance: 300.75 };
    const issues = checkStatements([first, next]);
    expect(issues.has(first)).toBe(false);
    expect(issues.get(next)).toEqual(['Balance rose by this amount. Check Money in.']);
    expect(next.drCr).toBe('DR');
    expect(postingKey({ ...first, chequeNo: '123' })).not.toBe(postingKey({ ...first, chequeNo: '124' }));
    expect(postingKey({ ...first, drCr: 'CR' })).not.toBe(postingKey(first));
    expect(postingKey({ ...first, missingBalance: true, chequeNo: '' })).toBeNull();
  });

  it('does not infer balance changes across skipped pages or excluded rows', () => {
    expect(checkStatements([rows[0]!, { ...rows[1]!, excluded: true }, rows[2]!]).size).toBe(0);
    const gap = [{ ...rows[0]!, sourcePage: 1 }, { ...rows[2]!, sourcePage: 3 }];
    expect(checkStatements(gap).size).toBe(0);
    expect(checkStatements(gap.reverse()).size).toBe(0);
  });

  it('rechecks matches after correcting a reference on a repeated PDF page', () => {
    const original = { ...rows[0]!, chequeNo: '0091', sourcePage: 1 };
    const repeated = { ...original, sourcePage: 2 };
    expect(checkStatements([original, repeated]).get(original)).toContain('Possible duplicate');
    const edited = { ...repeated, chequeNo: '0092' };
    expect(checkStatements([original, edited]).has(original)).toBe(false);
    expect(checkStatements([{ ...edited, chequeNo: 'A'.repeat(41), particulars: ' ' }]).size).toBe(1);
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
