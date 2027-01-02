import { formatStatementAmount } from './format';
import type { ReviewRow } from './pb-review';
import type { PbEntryRecord } from '../types/pb.types';

export type LocalRow = ReviewRow & { fileId: number; excluded?: boolean; rowId?: string };

const paise = (value: number) => Math.round(value * 100);

type MatchRow = Pick<PbEntryRecord, 'date' | 'drCr' | 'amount' | 'chequeNo' | 'balance' | 'particulars'> & { missingBalance?: boolean };

// Compare within one destination account. Repeated amounts alone are not evidence.
export function postingKey(row: MatchRow) {
  const reference = row.chequeNo.trim().toUpperCase().replace(/^(-+|—|0+|N\/A)$/, '');
  if (!row.amount || (!reference && row.missingBalance)) return null;
  return JSON.stringify([row.date, row.drCr, paise(row.amount), row.missingBalance ? null : paise(row.balance),
    reference, reference ? '' : row.particulars.trim().toLowerCase().replace(/\s+/g, ' ')]);
}

export function findMatches(rows: LocalRow[], saved: PbEntryRecord[]) {
  const matches = new Map<LocalRow, LocalRow | PbEntryRecord>();
  const seen = new Map<string, LocalRow | PbEntryRecord>();
  for (const row of [...saved, ...rows]) {
    if ('excluded' in row && row.excluded) continue;
    const key = postingKey(row);
    if (!key) continue;
    const prior = seen.get(key);
    if (prior && 'fileId' in row) {
      matches.set(row, prior);
      if ('fileId' in prior) matches.set(prior, row);
    } else seen.set(key, row);
  }
  return matches;
}

export function checkStatements(rows: LocalRow[], matches = findMatches(rows, [])) {
  const issues = new Map<LocalRow, string[]>();
  const files = new Map<number, LocalRow[]>();

  function flag(row: LocalRow, reason: string) {
    const messages = issues.get(row) ?? [];
    if (!messages.includes(reason)) messages.push(reason);
    issues.set(row, messages);
  }

  for (const row of rows) {
    if (!files.has(row.fileId)) files.set(row.fileId, []);
    files.get(row.fileId)!.push(row);
    if (row.excluded) continue;
    if (!row.particulars.trim() || row.particulars.trim().length > 240) flag(row, 'Enter a description of up to 240 characters');
    if (row.chequeNo.trim().length > 40) flag(row, 'Shorten the reference to 40 characters or fewer');
    if (row.directionUncertain) flag(row, 'Confirm debit or credit');
    if (row.missingBalance) flag(row, 'Missing balance');
    if (row.ambiguousAmount) flag(row, 'Check amount and reference columns');
    else if (!paise(row.amount)) flag(row, 'Missing amount');
    if (row.openingBalance !== undefined && !row.missingBalance && row.amount &&
        paise(row.balance) !== paise(row.openingBalance) + paise(row.deposits) - paise(row.withdrawals)) {
      flag(row, 'Check movement against opening balance');
    }
    if (row.deposits && row.withdrawals) flag(row, 'Both debit and credit');
    const flow = row.drCr === 'CR' ? row.deposits : row.withdrawals;
    if (paise(flow) !== paise(row.amount)) flag(row, 'Amount and direction disagree');

    const match = matches.get(row);
    if (match) flag(row, 'fileId' in match ? 'Possible duplicate' : 'Matches saved entry');
  }

  // Use statement order, including same-day transactions. Filters never change the baseline.
  for (const entries of files.values()) {
    if (entries[0]!.date > entries.at(-1)!.date) entries.reverse();
    for (let i = 1; i < entries.length; i++) {
      const prev = entries[i - 1]!;
      const row = entries[i]!;
      // Only consecutive postings can establish the expected balance.
      if (prev.excluded || row.excluded) continue;
      if (prev.sourcePage && row.sourcePage && Math.abs(row.sourcePage - prev.sourcePage) > 1) continue;
      if (row.date < prev.date) {
        flag(row, 'Check date order');
        continue;
      }
      if (row.missingBalance || prev.missingBalance || !row.amount) continue;
      const expected = paise(prev.balance) + paise(row.deposits) - paise(row.withdrawals);
      if (expected !== paise(row.balance)) {
        const change = paise(row.balance) - paise(prev.balance);
        if (change === (row.drCr === 'DR' ? 1 : -1) * paise(row.amount)) {
          flag(row, change > 0 ? 'Balance rose by this amount. Check Money in.' : 'Balance fell by this amount. Check Money out.');
        } else flag(row, 'Expected balance ₹' + formatStatementAmount(expected / 100));
      }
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
    directionUncertain: false, ambiguousAmount: false, balance: balance ?? 0, missingBalance: balance === null,
    netAmount: amount === row.amount ? row.netAmount : Math.max(0, paise(amount) - paise(row.tds)) / 100,
  };
}
