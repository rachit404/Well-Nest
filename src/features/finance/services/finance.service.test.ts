import * as XLSX from 'xlsx';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { xlsxBufferToCsv } from '@/features/finance/lib/spreadsheet';
import {
  addToGoal,
  createAccount,
  createGoal,
  importTransactionCsv,
  listAccounts,
  listGoals,
  listRecentTransactions,
  updateAccount,
  updateGoal,
} from '@/features/finance/services/finance.service';
import { getPlaceholderStore } from '@/lib/placeholder/store';

describe('finance editability, goal history, and imports', () => {
  beforeEach(() => {
    vi.stubEnv('MONGODB_URI', '');
    const store = getPlaceholderStore();
    store.accounts = [];
    store.transactions = [];
    store.transactionImports = [];
    store.goals = [];
  });

  it('updates an owned account and blocks another user from modifying it', async () => {
    await createAccount('user-a', { name: 'HDFC', kind: 'bank', openingBalance: '1000' });
    const [account] = await listAccounts('user-a');
    expect(account).toBeDefined();

    await updateAccount('user-a', account!.id, { name: 'HDFC Primary', kind: 'bank', openingBalance: '2500.50' });
    expect((await listAccounts('user-a'))[0]).toMatchObject({
      name: 'HDFC Primary',
      openingBalancePaise: 250_050,
      balancePaise: 250_050,
    });

    await expect(
      updateAccount('user-b', account!.id, { name: 'Hacked', kind: 'cash', openingBalance: '0' }),
    ).rejects.toThrow('That account was not found.');
  });

  it('records goal contributions and rejects lowering target below allocated amount', async () => {
    await createGoal('user-a', { name: 'Emergency fund', target: '10000', targetDate: '2027-06-30' });
    const [goal] = await listGoals('user-a');
    expect(goal).toBeDefined();

    await addToGoal('user-a', goal!.id, { amount: '2500', note: 'January deposit' });
    const [updated] = await listGoals('user-a');
    expect(updated?.allocatedPaise).toBe(250_000);
    expect(updated?.contributions).toHaveLength(1);
    expect(updated?.contributions?.[0]?.note).toBe('January deposit');

    await expect(
      updateGoal('user-a', goal!.id, { name: 'Emergency fund', target: '1000', targetDate: '' }),
    ).rejects.toThrow(/cannot be less/);

    await updateGoal('user-a', goal!.id, { name: 'Safety cushion', target: '15000', targetDate: '2027-12-31' });
    expect((await listGoals('user-a'))[0]).toMatchObject({
      name: 'Safety cushion',
      targetPaise: 1_500_000,
      allocatedPaise: 250_000,
      targetDate: '2027-12-31',
    });
  });

  it('imports only the selected CSV lines', async () => {
    await createAccount('user-a', { name: 'Bank', kind: 'bank', openingBalance: '0' });
    const csv = [
      'date,type,amount,category,account,description',
      '2026-12-01,expense,120,Food,Bank,Coffee',
      '2026-12-02,expense,450,Transport,Bank,Cab',
    ].join('\n');

    const record = await importTransactionCsv('user-a', 'statement.csv', csv, [3]);
    expect(record.rowsImported).toBe(1);
    expect(record.rowsSkipped).toBe(1);
    expect((await listRecentTransactions('user-a')).map((t) => t.description)).toEqual(['Cab']);
  });

  it('converts an .xlsx workbook first sheet into CSV text', () => {
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ['date', 'type', 'amount', 'category', 'account'],
      ['2026-12-05', 'income', '5000', 'Salary', 'Bank'],
    ]);
    XLSX.utils.book_append_sheet(workbook, sheet, 'Statement');
    const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const csv = xlsxBufferToCsv(buffer);
    expect(csv).toContain('date,type,amount,category,account');
    expect(csv).toContain('2026-12-05,income,5000,Salary,Bank');
  });
});
