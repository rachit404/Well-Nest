import { expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { getCurrentUser } from '@/lib/auth/session';
import { listPbEntries } from '@/features/pb/services/pb.service';
import { GET } from './route';

vi.mock('@/lib/auth/session', () => ({ getCurrentUser: vi.fn() }));
vi.mock('@/features/pb/services/pb.service', () => ({ listPbEntries: vi.fn() }));

it('rejects signed-out exports before reading any ledger rows', async () => {
  vi.mocked(getCurrentUser).mockResolvedValueOnce(null);
  const response = await GET(new Request('http://localhost/api/pb/export'));
  expect(response.status).toBe(401);
  expect(listPbEntries).not.toHaveBeenCalled();
});

it.each(['', 'first'])('exports the requested account scope "%s" in one PB sheet', async account => {
  vi.mocked(getCurrentUser).mockResolvedValueOnce({ id: 'demo', username: 'demo', timezone: 'Asia/Kolkata' });
  const rows = ['first', 'second'].map((accountId, i) => ({
    id: String(i), accountId, userId: 'demo', createdAt: new Date(), updatedAt: new Date(),
    duplicateKey: '', isOverlap: false, sourceFileName: null, sourcePage: null,
    date: i ? '2026-01-01' : '2026-01-03', bankName: accountId, chequeNo: '000123',
    particulars: 'Sample', drCr: 'DR' as const, withdrawals: 12.05, deposits: 0,
    balance: 88, amount: 12.05, tds: 0, netAmount: 12.05,
  }));
  vi.mocked(listPbEntries).mockResolvedValueOnce(rows.filter(row => !account || row.accountId === account));
  const response = await GET(new Request(
    'http://localhost/api/pb/export?accountId=' + account + '&startDate=2026-01-01&endDate=2026-01-31',
  ));
  expect(listPbEntries).toHaveBeenCalledWith('demo', account || undefined, '2026-01-01', '2026-01-31');
  expect(response.headers.get('Content-Disposition')).toContain(
    account ? 'PB-2026-01-03.xlsx' : 'PB-2026-01-01_to_2026-01-03.xlsx',
  );
  const book = XLSX.read(await response.arrayBuffer());
  expect(book.SheetNames).toEqual(['PB']);
  const data = XLSX.utils.sheet_to_json(book.Sheets.PB!, { header: 1 });
  expect(data).toHaveLength(account ? 2 : 3);
  expect(data[0]).toEqual(['DATE', 'CHQUE NO.', 'BANK NAME', 'PARTICULARS', 'WITHDRAWLS',
    'DEPOSITS', 'DR/CR', 'BALANCE', 'AMOUNT', 'TDS', 'Net Amt']);
  expect(data[1]).toEqual(['2026-01-03', '000123', 'first', 'Sample', 12.05, 0, 'DR', 88, 12.05, 0, 12.05]);
  if (!account) expect(data[2]).toContain('second');
});
