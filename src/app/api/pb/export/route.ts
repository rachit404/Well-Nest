import * as XLSX from 'xlsx';
import { getCurrentUser } from '@/lib/auth/session';
import { listPbEntries } from '@/features/pb/services/pb.service';

export const runtime = 'nodejs';

const COLUMNS = ['DATE', 'CHQUE NO.', 'BANK NAME', 'PARTICULARS', 'WITHDRAWLS', 'DEPOSITS', 'DR/CR', 'BALANCE', 'AMOUNT', 'TDS', 'Net Amt'] as const;

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { searchParams } = new URL(request.url);
  const accountId = searchParams.get('accountId') || undefined;
  const startDate = searchParams.get('startDate') || undefined;
  const endDate = searchParams.get('endDate') || undefined;
  const format = searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';

  const entries = await listPbEntries(user.id, accountId, startDate, endDate);

  const rows = entries.map((entry) => ({
    DATE: entry.date,
    'CHQUE NO.': entry.chequeNo,
    'BANK NAME': entry.bankName,
    PARTICULARS: entry.particulars,
    WITHDRAWLS: entry.withdrawals,
    DEPOSITS: entry.deposits,
    'DR/CR': entry.drCr,
    BALANCE: entry.balance,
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

  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(sheet);
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="PB-bank-statement.csv"',
      },
    });
  }

  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  return new Response(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="PB-bank-statement.xlsx"',
    },
  });
}
