import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OcrTextBlock } from '@/features/pb/lib/pb-parser';
import { getPlaceholderStore } from '@/lib/placeholder/store';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/config/env', () => ({
  getServerEnv: () => ({ NODE_ENV: 'test' }),
}));
vi.mock('@/features/pb/services/local-ocr.service', () => ({
  recognizePdfWithLocalOcr: vi.fn(),
}));

import {
  deleteAllPbEntries,
  deletePbEntries,
  importPbPdf,
  listDeletedPbAccounts,
  listPbAccounts,
  listPbEntries,
  restorePbAccount,
  schedulePbAccountDeletion,
} from '@/features/pb/services/pb.service';
import { recognizePdfWithLocalOcr } from '@/features/pb/services/local-ocr.service';

type PdfCell = { x: number; y: number; text: string };

function createPdf(pages: PdfCell[][]): ArrayBuffer {
  const fontObjectId = 3 + pages.length;
  const firstStreamId = fontObjectId + 1;
  const pageObjects = pages.map((_, index) =>
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1000 792] /Resources << /Font << /F1 ${fontObjectId} 0 R >> >> /Contents ${firstStreamId + index} 0 R >>`,
  );
  const streams = pages.map((cells) => {
    const commands = cells
      .map(({ x, y, text }) => `BT /F1 9 Tf 1 0 0 1 ${x} ${y} Tm (${text}) Tj ET`)
      .join('\n');
    return `<< /Length ${Buffer.byteLength(commands, 'ascii')} >>\nstream\n${commands}\nendstream`;
  });
  const pageIds = pages.map((_, index) => `${3 + index} 0 R`).join(' ');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pageIds}] /Count ${pages.length} >>`,
    ...pageObjects,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...streams,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Uint8Array.from(Buffer.from(pdf, 'ascii')).buffer;
}

function createNativePage(): PdfCell[] {
  return [
    { x: 25, y: 720, text: 'DATE' },
    { x: 95, y: 720, text: 'CHQUE NO.' },
    { x: 195, y: 720, text: 'BANK NAME' },
    { x: 295, y: 720, text: 'PARTICULARS' },
    { x: 510, y: 720, text: 'WITHDRAWLS' },
    { x: 600, y: 720, text: 'DEPOSITS' },
    { x: 680, y: 720, text: 'DR/CR' },
    { x: 745, y: 720, text: 'BALANCE' },
    { x: 820, y: 720, text: 'AMOUNT' },
    { x: 890, y: 720, text: 'TDS' },
    { x: 940, y: 720, text: 'NET AMT' },
    { x: 25, y: 695, text: '14/03/2025' },
    { x: 95, y: 695, text: '123456' },
    { x: 195, y: 695, text: 'Indian Bank' },
    { x: 295, y: 695, text: 'NEFT RENT' },
    { x: 510, y: 695, text: '1,250.00' },
    { x: 600, y: 695, text: '0.00' },
    { x: 680, y: 695, text: 'DR' },
    { x: 745, y: 695, text: '48,750.00' },
    { x: 820, y: 695, text: '1,250.00' },
    { x: 890, y: 695, text: '0.00' },
    { x: 940, y: 695, text: '1,250.00' },
  ];
}

function createOcrPageBlocks(): OcrTextBlock[] {
  const columns = [
    { x: 25, text: 'DATE' },
    { x: 95, text: 'CHQUE NO.' },
    { x: 195, text: 'BANK NAME' },
    { x: 295, text: 'PARTICULARS' },
    { x: 510, text: 'WITHDRAWLS' },
    { x: 600, text: 'DEPOSITS' },
    { x: 680, text: 'DR/CR' },
    { x: 745, text: 'BALANCE' },
    { x: 820, text: 'AMOUNT' },
    { x: 890, text: 'TDS' },
    { x: 940, text: 'NET AMT' },
  ];
  const rows = [
    [
      { x: 25, text: '15/03/2025' },
      { x: 95, text: '123457' },
      { x: 195, text: 'Indian Bank' },
      { x: 295, text: 'ELECTRICITY' },
      { x: 510, text: '250.00' },
      { x: 600, text: '0.00' },
      { x: 680, text: 'DR' },
      { x: 745, text: '48,500.00' },
      { x: 820, text: '250.00' },
      { x: 890, text: '0.00' },
      { x: 940, text: '250.00' },
    ],
    [
      { x: 25, text: '16/03/2025' },
      { x: 95, text: '123458' },
      { x: 195, text: 'Indian Bank' },
      { x: 295, text: 'INTERNET' },
      { x: 510, text: '500.00' },
      { x: 600, text: '0.00' },
      { x: 680, text: 'DR' },
      { x: 745, text: '48,000.00' },
      { x: 820, text: '500.00' },
      { x: 890, text: '0.00' },
      { x: 940, text: '500.00' },
    ],
  ];
  return [
    ...columns.map(({ x, text }) => ({
      text,
      bounding_box: { x, y: 20, width: text.length * 6, height: 10 },
    })),
    ...rows.flatMap((row, rowIndex) =>
      row.map(({ x, text }) => ({
        text,
        bounding_box: { x, y: 50 + rowIndex * 30, width: text.length * 6, height: 10 },
      })),
    ),
  ];
}

describe('importPbPdf', () => {
  const store = getPlaceholderStore();

  beforeEach(() => {
    store.pbAccounts = [{
      id: 'synthetic-account',
      userId: 'synthetic-user',
      accountName: 'Synthetic account',
      bankName: 'Indian Bank',
      accountNumber: '',
      createdAt: new Date('2025-01-01T00:00:00.000Z'),
      updatedAt: new Date('2025-01-01T00:00:00.000Z'),
    }];
    store.pbEntries = [];
    vi.mocked(recognizePdfWithLocalOcr).mockReset();
  });

  it('maps continuation pages using the header layout found on an earlier page', async () => {
    const allBlocks = createOcrPageBlocks();
    const firstPageBlocks = allBlocks.filter((block) => block.bounding_box?.y !== 80);
    const continuationBlocks = allBlocks
      .filter((block) => block.bounding_box?.y !== 20)
      .map((block) => ({
        ...block,
        text: block.text === '15/03/2025'
          ? '16/03/2025'
          : block.text === '16/03/2025'
            ? '17/03/2025'
            : block.text,
      }));
    vi.mocked(recognizePdfWithLocalOcr).mockResolvedValue({
      pages: [
        { page_number: 1, text: firstPageBlocks.map((block) => block.text).join('\n'), blocks: firstPageBlocks },
        { page_number: 2, text: continuationBlocks.map((block) => block.text).join('\n'), blocks: continuationBlocks },
      ],
      renderDpi: 72,
    });

    const result = await importPbPdf(
      'synthetic-user',
      'synthetic-account',
      'multi-page-statement.pdf',
      createPdf([createNativePage(), []]),
    );

    expect(recognizePdfWithLocalOcr).toHaveBeenCalledOnce();
    expect(result).toMatchObject({ imported: 3, skipped: 0, ocrUsed: true, partialPages: [] });
    expect(store.pbEntries.map((entry) => [entry.date, entry.sourcePage])).toEqual([
      ['2025-03-14', 1],
      ['2025-03-16', 2],
      ['2025-03-17', 2],
    ]);
  });

  it('uses OCR when a page has more transaction dates than mapped rows', async () => {
    const ocrBlocks = createOcrPageBlocks();
    vi.mocked(recognizePdfWithLocalOcr).mockResolvedValue({
      pages: [
        { page_number: 1, text: '', blocks: [] },
        { page_number: 2, text: ocrBlocks.map((block) => block.text).join('\n'), blocks: ocrBlocks },
      ],
      renderDpi: 72,
    });
    const partialPage = createNativePage().map((cell) =>
      cell.text === '14/03/2025' ? { ...cell, text: '15/03/2025' } : cell,
    );
    partialPage.push({ x: 25, y: 670, text: '16/03/2025' });

    const result = await importPbPdf(
      'synthetic-user',
      'synthetic-account',
      'partially-mapped-statement.pdf',
      createPdf([createNativePage(), partialPage]),
    );

    expect(recognizePdfWithLocalOcr).toHaveBeenCalledOnce();
    expect(result).toMatchObject({ imported: 3, skipped: 0, ocrUsed: true, partialPages: [] });
    expect(store.pbEntries.map((entry) => [entry.date, entry.sourcePage])).toEqual([
      ['2025-03-14', 1],
      ['2025-03-15', 2],
      ['2025-03-16', 2],
    ]);
  });

  it('flags dated OCR content that could not be mapped', async () => {
    const allBlocks = createOcrPageBlocks();
    const partialBlocks = allBlocks.filter((block) => block.bounding_box?.y !== 80);
    vi.mocked(recognizePdfWithLocalOcr).mockResolvedValue({
      pages: [
        { page_number: 1, text: '', blocks: [] },
        { page_number: 2, text: allBlocks.map((block) => block.text).join('\n'), blocks: partialBlocks },
      ],
      renderDpi: 72,
    });

    const result = await importPbPdf(
      'synthetic-user',
      'synthetic-account',
      'unmapped-ocr-row.pdf',
      createPdf([[], []]),
    );

    expect(result).toMatchObject({ imported: 1, ocrUsed: true, partialPages: [2] });
    expect(result.pageDiagnostics.find((page) => page.pageNumber === 2)).toMatchObject({
      dateCandidates: 2,
      mappedRows: 1,
      ocrRows: 1,
    });
  });

  describe('PB account deletion retention', () => {
    const store = getPlaceholderStore();

    beforeEach(() => {
      const now = new Date('2026-01-01T00:00:00.000Z');
      store.pbAccounts = [{
        id: 'retained-account',
        userId: 'retained-user',
        accountName: 'Retention account',
        bankName: 'Indian Bank',
        accountNumber: '',
        createdAt: now,
        updatedAt: now,
      }];
      store.pbEntries = [{
        id: 'retained-entry',
        userId: 'retained-user',
        accountId: 'retained-account',
        date: '2025-03-14',
        chequeNo: '',
        bankName: 'Indian Bank',
        particulars: 'Test transaction',
        withdrawals: 100,
        deposits: 0,
        drCr: 'DR',
        balance: 900,
        amount: 100,
        tds: 0,
        netAmount: 100,
        sourceFileName: null,
        sourcePage: null,
        duplicateKey: 'retained-entry',
        isOverlap: false,
        createdAt: now,
        updatedAt: now,
      }];
    });

    it('hides an account and its entries while allowing restoration during the 14-day window', async () => {
      const now = Date.now();
      await schedulePbAccountDeletion('retained-user', 'retained-account');

      const deletedAccounts = await listDeletedPbAccounts('retained-user');
      expect(deletedAccounts).toHaveLength(1);
      expect(deletedAccounts[0]?.purgeAt?.getTime()).toBeGreaterThan(now);
      expect(await listPbAccounts('retained-user')).toHaveLength(0);
      expect(await listPbEntries('retained-user')).toHaveLength(0);

      await restorePbAccount('retained-user', 'retained-account');

      expect(await listDeletedPbAccounts('retained-user')).toHaveLength(0);
      expect(await listPbAccounts('retained-user')).toHaveLength(1);
      expect(await listPbEntries('retained-user')).toHaveLength(1);
    });

    it('purges expired placeholder accounts and their entries on the next PB read', async () => {
      const expiredAt = new Date(Date.now() - 1_000);
      store.pbAccounts[0]!.purgeAt = expiredAt;
      store.pbEntries[0]!.purgeAt = expiredAt;

      expect(await listDeletedPbAccounts('retained-user')).toHaveLength(0);
      expect(await listPbAccounts('retained-user')).toHaveLength(0);
      expect(await listPbEntries('retained-user')).toHaveLength(0);
      expect(store.pbEntries).toHaveLength(0);
    });
  });

  describe('bulk entry deletion', () => {
    const store = getPlaceholderStore();

    const seededEntry = (id: string, userId: string, accountId: string) => ({
      id,
      userId,
      accountId,
      date: '2025-03-14',
      chequeNo: '',
      bankName: 'Indian Bank',
      particulars: `Seeded ${id}`,
      withdrawals: 100,
      deposits: 0,
      drCr: 'DR' as const,
      balance: 900,
      amount: 100,
      tds: 0,
      netAmount: 100,
      sourceFileName: null,
      sourcePage: null,
      duplicateKey: id,
      isOverlap: false,
      createdAt: new Date('2025-01-01T00:00:00.000Z'),
      updatedAt: new Date('2025-01-01T00:00:00.000Z'),
    });

    beforeEach(() => {
      store.pbAccounts = [];
      store.pbEntries = [
        seededEntry('bulk-1', 'bulk-user', 'bulk-account'),
        seededEntry('bulk-2', 'bulk-user', 'bulk-account'),
        seededEntry('bulk-3', 'bulk-user', 'bulk-account'),
        seededEntry('other-user-entry', 'other-user', 'bulk-account'),
      ];
    });

    it('deletes only the requested filtered rows that belong to the user', async () => {
      const deleted = await deletePbEntries('bulk-user', ['bulk-1', 'bulk-3']);

      expect(deleted).toBe(2);
      expect(store.pbEntries.map((entry) => entry.id)).toEqual(['bulk-2', 'other-user-entry']);
    });

    it('refuses an empty filtered selection', async () => {
      await expect(deletePbEntries('bulk-user', [])).rejects.toThrow(/no statement entries/i);
      expect(store.pbEntries).toHaveLength(4);
    });

    it('clears every entry the user owns across accounts when deleting all', async () => {
      const deleted = await deleteAllPbEntries('bulk-user');

      expect(deleted).toBe(3);
      expect(store.pbEntries.map((entry) => entry.id)).toEqual(['other-user-entry']);
    });

    it('reports nothing to delete when the user has no entries', async () => {
      await deleteAllPbEntries('bulk-user');
      await expect(deleteAllPbEntries('bulk-user')).rejects.toThrow(/no statement entries/i);
    });
  });
});
