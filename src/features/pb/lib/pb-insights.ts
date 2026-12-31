import type { ParsedRow } from './pb-parser';
import { suggestCategory } from './pb-review';

export type InsightRow = ParsedRow & { category?: string };
type Kind = 'Transfers' | 'Spending' | 'Refunds' | 'Income';

function transactionKind(direction: InsightRow['drCr'], category: string): Kind {
  if (category === 'Transfers') return 'Transfers';
  if (direction === 'DR') return 'Spending';
  return category === 'Refunds' ? 'Refunds' : 'Income';
}

function merchant(row: InsightRow) {
  // Ignore long numeric payment references, but retain short store numbers.
  return row.particulars.toLowerCase().replace(/\b\d{6,}\b/g, '').replace(/[\s/|:-]+/g, ' ').trim();
}

export function priorMonth(month: string) {
  const year = Number(month.slice(0, 4));
  const n = Number(month.slice(5));
  return n === 1 ? (year - 1) + '-12' : year + '-' + String(n - 1).padStart(2, '0');
}

export function analyzeStatements(rows: InsightRow[], rules: ReadonlyMap<string, string>) {
  const transactions = rows.map(row => {
    const name = merchant(row);
    const key = name ? (row.drCr === 'DR' ? 'Out · ' : 'In · ') + name : '';
    const category = rules.get(key) ?? row.category ?? suggestCategory(row);
    const kind = transactionKind(row.drCr, category);
    const amount = Math.round((row.drCr === 'DR' ? row.withdrawals : row.deposits) * 100);
    return { row, key, category, kind, amount, month: row.date.slice(0, 7), recurring: false, unusual: false };
  });
  const months = [...new Set(transactions.map(t => t.month))].sort().reverse();
  const merchants = [...new Set(transactions.map(t => t.key).filter(Boolean))].sort();
  const spending = transactions.filter(t => t.kind === 'Spending' && t.amount > 0);
  const amounts = spending.map(t => t.amount).sort((a, b) => a - b);
  const middle = Math.floor(amounts.length / 2);
  const median = amounts.length ? (amounts[middle]! + amounts[Math.ceil(amounts.length / 2) - 1]!) / 2 : 0;

  const charges = new Map<string, typeof spending>();
  for (const t of spending) {
    t.unusual = amounts.length >= 5 && t.amount >= median * 3;
    if (!t.key || t.key === 'Out · bank transaction') continue;
    const key = JSON.stringify([t.key, t.amount]);
    if (!charges.has(key)) charges.set(key, []);
    charges.get(key)!.push(t);
  }
  for (const payments of charges.values()) {
    const byMonth = new Map<string, typeof spending>();
    for (const payment of payments) {
      if (!byMonth.has(payment.month)) byMonth.set(payment.month, []);
      byMonth.get(payment.month)!.push(payment);
    }
    for (const payment of payments) {
      const prior = byMonth.get(priorMonth(payment.month));
      if (prior?.length !== 1 || byMonth.get(payment.month)!.length !== 1) continue;
      const days = (Date.parse(payment.row.date) - Date.parse(prior[0]!.row.date)) / 86400000;
      if (days >= 25 && days <= 35) payment.recurring = prior[0]!.recurring = true;
    }
  }
  return { transactions, months, merchants, median, sampleSize: amounts.length };
}

export type Analysis = ReturnType<typeof analyzeStatements>;

export function monthSummary(analysis: Analysis, month: string) {
  const entries = analysis.transactions.filter(t => t.month === month);
  const totals: Record<Kind, number> = { Income: 0, Spending: 0, Transfers: 0, Refunds: 0 };
  const categories = new Map<string, number>();
  for (const t of entries) {
    totals[t.kind] += t.amount;
    if (t.kind === 'Spending') categories.set(t.category, (categories.get(t.category) ?? 0) + t.amount);
  }
  return { entries, totals, categories: [...categories].sort((a, b) => b[1] - a[1]) };
}
