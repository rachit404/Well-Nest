import * as XLSX from 'xlsx';
import type { ParsedRow } from './pb-parser';

const COLUMNS = ['DATE', 'CHQUE NO.', 'BANK NAME', 'PARTICULARS', 'WITHDRAWLS', 'DEPOSITS', 'DR/CR', 'BALANCE', 'AMOUNT', 'TDS', 'Net Amt'] as const;

export function pbWorkbook(entries: readonly ParsedRow[]) {
  const rows = entries.map((entry) => ({
    DATE: entry.date,
    'CHQUE NO.': entry.chequeNo,
    'BANK NAME': entry.bankName,
    PARTICULARS: entry.particulars,
    WITHDRAWLS: entry.withdrawals,
    DEPOSITS: entry.deposits,
    'DR/CR': entry.drCr,
    BALANCE: entry.missingBalance ? null : entry.balance,
    AMOUNT: entry.amount,
    TDS: entry.tds,
    'Net Amt': entry.netAmount,
  }));

  const sheet = XLSX.utils.aoa_to_sheet([
    [...COLUMNS],
    ...rows.map((row) => COLUMNS.map((col) => row[col])),
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'PB');

  sheet['!cols'] = [14, 16, 22, 48, 16, 16, 9, 16, 16, 14, 16].map(wch => ({ wch }));
  sheet['!autofilter'] = { ref: sheet['!ref']! };
  return { workbook, sheet };
}
