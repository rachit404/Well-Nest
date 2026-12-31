import { formatStatementAmount } from './format';
import type { ReviewRow } from './pb-review';

export type LocalRow = ReviewRow & { fileId: number; excluded?: boolean };

const paise = (value: number) => Math.round(value * 100);

export function checkStatements(rows: LocalRow[]) {
  const issues = new Map<LocalRow, string[]>();
  const files = new Map<number, LocalRow[]>();
  const seen = new Map<string, LocalRow>();

  function flag(row: LocalRow, reason: string) {
    const messages = issues.get(row) ?? [];
    if (!messages.includes(reason)) messages.push(reason);
    issues.set(row, messages);
  }

  for (const row of rows) {
    if (row.excluded) continue;
    if (!files.has(row.fileId)) files.set(row.fileId, []);
    files.get(row.fileId)!.push(row);
    if (row.missingBalance) flag(row, 'Missing balance');
    if (!paise(row.amount)) flag(row, 'Missing amount');
    if (row.deposits && row.withdrawals) flag(row, 'Both debit and credit');
    const flow = row.drCr === 'CR' ? row.deposits : row.withdrawals;
    if (paise(flow) !== paise(row.amount)) flag(row, 'Amount and direction disagree');

    const key = JSON.stringify([row.date, row.drCr, paise(row.amount), row.chequeNo,
      row.particulars.trim().toLowerCase().replace(/\s+/g, ' ')]);
    const prior = seen.get(key);
    if (prior) {
      flag(prior, 'Possible duplicate');
      flag(row, 'Possible duplicate');
    } else seen.set(key, row);
  }

  // Use statement order, including same-day transactions. Filters never change the baseline.
  for (const entries of files.values()) {
    if (entries[0]!.date > entries.at(-1)!.date) entries.reverse();
    for (let i = 1; i < entries.length; i++) {
      const prev = entries[i - 1]!;
      const row = entries[i]!;
      if (row.date < prev.date) {
        flag(row, 'Check date order');
        continue;
      }
      if (row.missingBalance || prev.missingBalance || !row.amount) continue;
      const expected = paise(prev.balance) + paise(row.deposits) - paise(row.withdrawals);
      if (expected !== paise(row.balance)) flag(row, 'Expected balance ₹' + formatStatementAmount(expected / 100));
    }
  }
  return issues;
}

export function correctRow(row: LocalRow, date: string, particulars: string, drCr: 'DR' | 'CR',
  amount: number, balance: number | null): LocalRow {
  return {
    ...row, date, particulars, drCr, amount,
    deposits: drCr === 'CR' ? amount : 0,
    withdrawals: drCr === 'DR' ? amount : 0,
    balance: balance ?? 0, missingBalance: balance === null,
    netAmount: amount === row.amount ? row.netAmount : Math.max(0, paise(amount) - paise(row.tds)) / 100,
  };
}
