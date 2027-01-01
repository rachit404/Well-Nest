import { apiRoute } from '@/lib/api/route';
import { pbExcelFilename } from '@/features/pb/lib/pb-filename';
import { pbWorkbook } from '@/features/pb/lib/pb-export';
import * as XLSX from 'xlsx';
import { getCurrentUser } from '@/lib/auth/session';
import { listPbEntries } from '@/features/pb/services/pb.service';

export const runtime = 'nodejs';

export const GET = apiRoute('/api/pb/export', 'GET', async (request: Request) => {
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

  const { sheet, workbook } = pbWorkbook(entries);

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
      'Content-Disposition': `attachment; filename="${pbExcelFilename(entries)}"`,
    },
  });
});
