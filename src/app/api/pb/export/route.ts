import * as XLSX from 'xlsx';
import { requireUser } from '@/lib/auth/session';
import { listPbEntries } from '@/features/pb/services/pb.service';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(request.url);
  const accountId = searchParams.get('accountId') || undefined;
  const startDate = searchParams.get('startDate') || undefined;
  const endDate = searchParams.get('endDate') || undefined;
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

  const columns = ['DATE', 'CHQUE NO.', 'BANK NAME', 'PARTICULARS', 'WITHDRAWLS', 'DEPOSITS', 'DR/CR', 'BALANCE', 'AMOUNT', 'TDS', 'Net Amt'];
  const sheet = XLSX.utils.aoa_to_sheet([columns, ...rows.map((row) => columns.map((column) => row[column as keyof typeof row]))]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'PB');
  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

  return new Response(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="PB-bank-statement.xlsx"',
    },
  });
}
