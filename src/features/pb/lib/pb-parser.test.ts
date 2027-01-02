import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasColumnBands } from './pb-page-detection';
import { readStatement } from './pb-review';
import { checkStatements } from './pb-checks';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  reconcileDirections,
  countPdfDateOccurrences,
  parsePdfOcrPage,
  parsePdfPageItems,
  parsePdfStatementText,
} from '@/features/pb/lib/pb-parser';

function createSyntheticStatementPdf(): Uint8Array {
  const cells = [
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
  return statementPdf(cells);
}

type Cell = { x: number; y: number; text: string };

function statementPdf(cells: Cell[], pages = 1, perPage?: Cell[][]) {
  const streams = (perPage ?? [cells]).map(entries => entries
    .map(({ x, y, text }) => `BT /F1 9 Tf 1 0 0 1 ${x} ${y} Tm (${text}) Tj ET`)
    .join('\n'));
  const kids = Array.from({ length: pages }, (_, i) => (i + 4 + streams.length) + ' 0 R');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...streams.map(commands => `<< /Length ${Buffer.byteLength(commands, 'ascii')} >>\nstream\n${commands}\nendstream`),
    ...kids.map((_, i) => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1000 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${perPage ? 4 + i : 4} 0 R >>`),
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
  return new Uint8Array(Buffer.from(pdf, 'ascii'));
}

// Use PDF.js's Node build with its own worker path for the browser reader tests.
vi.mock('pdfjs-dist', async () => ({
  getDocument: (await import('pdfjs-dist/legacy/build/pdf.mjs')).getDocument,
  // Fail if the browser worker URL is ever assigned during Node extraction.
  GlobalWorkerOptions: Object.freeze({}),
}));

const scan = vi.hoisted(() => vi.fn());
vi.mock('./pb-scanner', () => ({ startScanner: async () => ({ scan, close: vi.fn() }) }));

afterEach(() => {
  vi.unstubAllGlobals();
  scan.mockReset();
});

it.each(['auto', 'tesseract'] as const)('limits %s OCR to table and continuation pages', async mode => {
  const pages = [
    ['Date Description Debit Credit Balance', '01/11/2026 Cafe DR 5.00 95.00'],
    ['02/11/2026 Refund CR 5.00 100.00'],
    ['Period: 01 Nov 2026 - 30 Nov 2026', 'Account Summary', 'Opening balance 100.00'],
    ['01/12/2026 Page 4 of 5', 'Terms and conditions'],
    ['01 Nov 2026 - 30 Nov 2026', 'Important information'],
  ].map(lines => lines.map((text, i) => ({ x: 25, y: 700 - i * 20, text })));
  const file = new File([statementPdf([], pages.length, pages)], 'mixed.pdf');
  const fetch = vi.fn().mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', fetch);
  scan.mockImplementation((page: { pageNumber: number }) =>
    parsePdfStatementText(pages[page.pageNumber - 1]!.at(-1)!.text, file.name));
  const result = await readStatement(file, () => {}, { devOcr: { mode, force: true } });
  if (mode === 'auto') {
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch.mock.calls[0]![1].body.get('page_range')).toBe('1,2');
  } else expect(fetch).not.toHaveBeenCalled();
  expect(scan.mock.calls.map(([page]) => page.pageNumber)).toEqual([1, 2]);
  expect(result.pageCount).toBe(5);
  expect(result.emptyPages).toEqual([]);
  expect(result.rows.map(row => row.drCr)).toEqual(['DR', 'CR']);
});

it('does not retry a scanned summary returned by Docker as a browser OCR job', async () => {
  const file = new File([statementPdf([])], 'summary.pdf');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
    pages: [{ page_number: 1, text: '01 Nov 2026 - 30 Nov 2026\nBalance summary', blocks: [] }], renderDpi: 200,
  })));
  const result = await readStatement(file, () => {}, { devOcr: { mode: 'auto', force: true } });
  expect(scan).not.toHaveBeenCalled();
  expect(result.rows).toEqual([]);
});

it('separates a scanned table preview from a paragraph without recognizing words', () => {
  const data = new Uint8ClampedArray(200 * 80 * 4).fill(255);
  const image = { width: 200, height: 80, data } as ImageData;
  for (const top of [10, 30, 50]) {
    for (let y = top; y < top + 5; y++) {
      for (const x of [10, 60, 160]) data.fill(0, (y * 200 + x) * 4, (y * 200 + x + 25) * 4);
    }
  }
  expect(hasColumnBands(image)).toBe(true);
  for (const top of [10, 30, 50]) {
    for (let y = top; y < top + 5; y++) data.fill(0, (y * 200 + 10) * 4, (y * 200 + 160) * 4);
  }
  expect(hasColumnBands(image)).toBe(false);
});

it('uses one Docker job per PDF and falls back only for unmapped pages', async () => {
  const file = new File([statementPdf([], 2)], 'scan.pdf');
  const fetch = vi.fn().mockResolvedValue(Response.json({
    pages: [{ page_number: 1, blocks: [], text: '01/01/2026 Metro DR 10.00 990.00' }], renderDpi: 200,
  }));
  vi.stubGlobal('fetch', fetch);
  scan.mockResolvedValue(parsePdfStatementText('02/01/2026 Salary CR 10.00 1000.00', file.name));
  const result = await readStatement(file, () => {}, { devOcr: { mode: 'auto', force: false } });
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledWith('/api/pb/ocr', expect.objectContaining({ body: file, redirect: 'error' }));
  expect(scan).toHaveBeenCalledOnce();
  expect(result.rows.map(row => row.drCr)).toEqual(['DR', 'CR']);
  expect(result.sources).toContain('Docker 1 · Tesseract.js 1');
});

it.each(['auto', 'service', 'tesseract'] as const)('respects %s mode when Docker is offline', async mode => {
  const fetch = vi.fn().mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', fetch);
  scan.mockResolvedValue([]);
  const result = await readStatement(sampleFile(1), () => {}, { devOcr: { mode, force: true } });
  expect(fetch).toHaveBeenCalledTimes(mode === 'tesseract' ? 0 : 1);
  expect(scan).toHaveBeenCalledTimes(mode === 'service' ? 0 : 1);
  expect(result.rows).toHaveLength(40);
});

it('never submits a scanned PDF without the dev configuration', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  scan.mockResolvedValue([]);
  const progress = vi.fn();
  const result = await readStatement(new File([statementPdf([], 2)], 'sample.pdf'), progress);
  expect(fetch).not.toHaveBeenCalled();
  expect(scan).toHaveBeenCalledTimes(2);
  expect(result).toMatchObject({ pageCount: 2, emptyPages: [1, 2], sources: undefined });
  expect(progress.mock.calls.map(([, , stage]) => stage)).toEqual([
    'checking', 'checking', 'processing', 'processing', 'finalizing',
  ]);
});

function sampleFile(pages: number) {
  const cells = Array.from({ length: 40 }, (_, i) => ({
    x: 25, y: 740 - 16 * i, text: '01/01/2026 Metro DR 10.00 990.00',
  }));
  return new File([statementPdf(cells, pages)], 'sample.pdf');
}

it('reads 10,000 text transactions at the page limit with fetch blocked', async () => {
  const fetch = vi.fn().mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', fetch);
  try {
    const result = await readStatement(sampleFile(250), () => {});
    expect(result.rows).toHaveLength(10_000);
    expect(result.rows.at(-1)?.sourcePage).toBe(250);
    expect(result.emptyPages).toEqual([]);
    expect(result.scannedPages).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
}, 20000);

it('stops between pages and can read the next file', async () => {
  const controller = new AbortController();
  const read = readStatement(sampleFile(3), page => {
    if (page === 2) controller.abort();
  }, { signal: controller.signal });
  await expect(read).rejects.toMatchObject({ name: 'AbortError' });
  expect((await readStatement(sampleFile(1), () => {})).rows).toHaveLength(40);
});

describe('parsePdfStatementText', () => {
  it('maps a debit statement row without treating the date or cheque number as amounts', () => {
    const rows = parsePdfStatementText('2025-03-14 123456 NEFT RENT PAYMENT 1,250.00 48,750.00 DR', 'statement.pdf');

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      date: '2025-03-14',
      chequeNo: '123456',
      particulars: 'NEFT RENT PAYMENT',
      withdrawals: 1250,
      deposits: 0,
      drCr: 'DR',
      balance: 48750,
    });
  });

  it('maps dates written with abbreviated month names and counts them for partial-page detection', () => {
    const text = '12 Jun 2026 123456 NEFT RENT PAYMENT 532.00 4,468.00 DR';
    const rows = parsePdfStatementText(text, 'statement.pdf');

    expect(countPdfDateOccurrences(`${text}\n13 June 2026`)).toBe(2);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      date: '2026-06-12',
      chequeNo: '123456',
      particulars: 'NEFT RENT PAYMENT',
      withdrawals: 532,
      balance: 4468,
      drCr: 'DR',
    });
  });

  it('maps a synthetic one-page PDF using the statement columns and text positions', async () => {
    const loadingTask = pdfjs.getDocument({
      data: createSyntheticStatementPdf(),
      useWorkerFetch: false,
    });
    const document = await loadingTask.promise;
    const page = await document.getPage(1);
    const content = await page.getTextContent();
    const items = content.items.flatMap((item) =>
      'str' in item ? [{ str: item.str, transform: item.transform, width: item.width }] : [],
    );

    expect(parsePdfPageItems(items, 'synthetic-statement.pdf', 1, 'Fallback Bank')).toMatchObject([
      {
        date: '2025-03-14',
        chequeNo: '123456',
        bankName: 'Indian Bank',
        particulars: 'NEFT RENT',
        withdrawals: 1250,
        deposits: 0,
        drCr: 'DR',
        balance: 48750,
        amount: 1250,
        tds: 0,
        netAmount: 1250,
        sourcePage: 1,
      },
    ]);
    await loadingTask.destroy();
  });

  it('maps OCR text blocks by their page coordinates', () => {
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
    const values = [
      { x: 25, text: '14/03/2025' },
      { x: 95, text: '123456' },
      { x: 195, text: 'Indian Bank' },
      { x: 295, text: 'NEFT RENT' },
      { x: 510, text: '1,250.00' },
      { x: 600, text: '0.00' },
      { x: 680, text: 'DR' },
      { x: 745, text: '48,750.00' },
      { x: 820, text: '1,250.00' },
      { x: 890, text: '0.00' },
      { x: 940, text: '1,250.00' },
    ];
    const blocks = [...columns, ...values].map(({ x, text }, index) => ({
      text,
      bounding_box: { x, y: index < columns.length ? 20 : 50, width: text.length * 6, height: 10 },
    }));

    expect(parsePdfOcrPage(
      blocks,
      [...columns, ...values].map(({ text }) => text).join(' '),
      'scanned-statement.pdf',
      1,
      'Fallback Bank',
      72,
    )).toMatchObject([
      {
        date: '2025-03-14',
        chequeNo: '123456',
        bankName: 'Indian Bank',
        particulars: 'NEFT RENT',
        withdrawals: 1250,
        deposits: 0,
        drCr: 'DR',
        balance: 48750,
        amount: 1250,
        tds: 0,
        netAmount: 1250,
        sourcePage: 1,
      },
    ]);
  });

  it('combines column headings split across OCR blocks and merges adjacent labels', () => {
    const blocks = [
      { text: 'Statement period 01/03/2025 to 31/03/2025', x: 40, y: 100, width: 700, height: 35 },
      { text: 'INDIANBANKSTATEMENT', x: 40, y: 350, width: 430, height: 35 },
      { text: 'DATE', x: 36, y: 498, width: 97, height: 42 },
      { text: 'CHQUENO.BANKNAMEPARTICULARS', x: 247, y: 499, width: 698, height: 36 },
      { text: 'WITHDRAWLSDEPOSITSDR/CRBALANCE', x: 1159, y: 500, width: 727, height: 35 },
      { text: 'AMOUNTTDS', x: 1960, y: 499, width: 241, height: 36 },
      { text: 'NET AMT', x: 2240, y: 500, width: 154, height: 36 },
      { text: '14/03/2025', x: 41, y: 570, width: 175, height: 36 },
      { text: '123456', x: 235, y: 571, width: 126, height: 34 },
      { text: 'Indian Bank', x: 472, y: 565, width: 188, height: 46 },
      { text: 'NEFT RENT', x: 709, y: 572, width: 339, height: 33 },
      { text: '1,250.00', x: 1158, y: 569, width: 139, height: 41 },
      { text: '0.00', x: 1398, y: 567, width: 78, height: 41 },
      { text: 'DR', x: 1596, y: 567, width: 60, height: 42 },
      { text: '48,750.00', x: 1723, y: 570, width: 156, height: 37 },
      { text: '1,250.00', x: 1960, y: 570, width: 139, height: 37 },
      { text: '0.00', x: 2123, y: 571, width: 75, height: 35 },
      { text: '1,250.00', x: 2244, y: 571, width: 137, height: 37 },
    ].map(({ text, x, y, width }) => ({
      text,
      bounding_box: { x, y, width, height: 35 },
    }));

    expect(parsePdfOcrPage(
      blocks,
      blocks.map((block) => block.text).join('\n'),
      'synthetic-scan.pdf',
      1,
      'Fallback Bank',
      200,
    )).toMatchObject([
      {
        date: '2025-03-14',
        chequeNo: '123456',
        bankName: 'Indian Bank',
        particulars: 'NEFT RENT',
        withdrawals: 1250,
        deposits: 0,
        drCr: 'DR',
        balance: 48750,
        amount: 1250,
        tds: 0,
        netAmount: 1250,
        sourcePage: 1,
      },
    ]);
  });

  it('does not turn a date-only line into a transaction row', () => {
    const headerCells = [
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
    const items = headerCells.map(({ x, text }) => ({
      str: text,
      transform: [1, 0, 0, 1, x, 720],
      width: text.length * 5,
    }));
    items.push({
      str: '16/03/2025',
      transform: [1, 0, 0, 1, 25, 695],
      width: 45,
    });

    expect(parsePdfPageItems(items, 'statement.pdf', 1, 'Indian Bank')).toEqual([]);
  });

  it('ignores malformed dates and lines without transaction amounts', () => {
    const rows = parsePdfStatementText(
      '2025-02-30 123456 INVALID DATE 1,000.00 5,000.00 DR\nAccount statement opening balance',
      'statement.pdf',
    );

    expect(rows).toEqual([]);
  });
});

describe('unbranded statement columns', () => {
  function line(y: number, cells: [number, string, number?][]) {
    return cells.map(([x, text, width]) => ({
      text, bounding_box: { x, y, width: width ?? text.length * 5, height: 9 },
    }));
  }

  function parse(blocks: ReturnType<typeof line>) {
    return parsePdfOcrPage(blocks, blocks.map(b => b.text).join('\n'), 'sample.pdf', 1, '', 72);
  }

  it.each([
    ['Chq/Ref.', 'No.', 'Withdrawal (Dr.)', 'Deposit (Cr.)'],
    ['Reference', 'Number', 'Money Out', 'Money In'],
    ['UTR', 'No.', 'Debit Amount', 'Credit Amount'],
  ])('isolates %s and wrapped references, serials and description continuations', (ref, no, debit, credit) => {
    const rows = parse([
      ...line(10, [[50, 'Date'], [130, 'Description'], [310, ref], [366, no],
        [410, debit], [520, credit], [630, 'Balance']]),
      ...line(28, [[130, 'Opening Balance'], [650, '500.00']]),
      ...line(50, [[10, '10'], [50, '01'], [66, 'Nov'], [90, '2026'], [130, 'UPI/Shop42/123456'],
        [310, 'REF-123456789012'], [575, '100.00'], [650, '600.00']]),
      ...line(62, [[130, 'invoice 234'], [310, 'AB45']]),
      ...line(84, [[10, '11'], [50, '02 Nov 2026'], [130, 'Payment'], [310, '000123456789'],
        [468, '25.15'], [650, '574.85']]),
    ]);
    expect(rows).toMatchObject([
      { date: '2026-11-01', particulars: 'UPI/Shop42/123456 invoice 234', chequeNo: 'REF-123456789012AB45',
        drCr: 'CR', deposits: 100, withdrawals: 0, openingBalance: 500, balance: 600 },
      { date: '2026-11-02', chequeNo: '000123456789', drCr: 'DR', withdrawals: 25.15, deposits: 0, balance: 574.85 },
    ]);
    const review = rows.map(row => ({ ...row, category: 'Other', fileId: 1 }));
    expect(checkStatements(review).size).toBe(0);
    review[0]!.openingBalance = 499;
    expect(checkStatements(review).get(review[0]!)).toContain('Check movement against opening balance');
  });

  it('uses column labels rather than order and accepts Indian digit grouping', () => {
    const rows = parse([
      ...line(10, [[20, 'Date'], [120, 'Details'], [300, 'Credit'], [420, 'Debit'], [540, 'Running Balance']]),
      ...line(30, [[20, '01-01-2026'], [120, 'Transfer 778'], [280, '1,23,456.78', 85], [555, '1,23,456.78']]),
    ]);
    expect(rows[0]).toMatchObject({ particulars: 'Transfer 778', drCr: 'CR', deposits: 123456.78, withdrawals: 0 });
  });

  it('infers a single amount from the opening balance without a direction marker', () => {
    const rows = parse([
      ...line(10, [[20, 'Posting Date'], [120, 'Details'], [300, 'Amount'], [420, 'Balance']]),
      ...line(30, [[120, 'Opening balance'], [420, '100.00']]),
      ...line(50, [[20, '02/11/2026'], [120, 'Transfer'], [300, '22.00'], [420, '122.00']]),
    ]);
    reconcileDirections(rows);
    expect(rows[0]).toMatchObject({ drCr: 'CR', deposits: 22, withdrawals: 0 });
  });

  it.each(['012345678912', '12345 50.00', 'ABC-100 50.00', '50.00 25.00'])(
    'holds ambiguous money cells out of totals (%s)', (value) => {
      const rows = parse([
        ...line(10, [[20, 'Date'], [120, 'Details'], [300, 'Debit'], [420, 'Credit'], [540, 'Balance']]),
        ...line(30, [[20, '01-01-2026'], [120, 'Purchase'], [300, value], [540, '150.00']]),
      ]);
      expect(rows[0]).toMatchObject({ ambiguousAmount: true, amount: 0, deposits: 0, withdrawals: 0 });
    });

  it('retains digits inside text-only descriptions', () => {
    const [row] = parsePdfStatementText('01/01/2026 UPI/SHOP42/234567890123 Invoice 12 DR 100.00 900.00', 'x');
    expect(row).toMatchObject({ particulars: 'UPI/SHOP42/234567890123 Invoice 12', withdrawals: 100, balance: 900 });
  });
});

describe('bank statement layouts', () => {
  const layouts = [
    ['HDFC Bank', ['Date', 'Narration', 'Chq./Ref.No.', 'Value Dt', 'Withdrawal Amt.', 'Deposit Amt.', 'Closing Balance']],
    ['State Bank of India', ['Txn Date', 'Value Date', 'Description', 'Ref No./Cheque No.', 'Debit', 'Credit', 'Balance']],
    ['ICICI Bank', ['S No.', 'Value Date', 'Transaction Date', 'Cheque Number', 'Transaction Remarks', 'Withdrawal Amount', 'Deposit Amount', 'Balance']],
    ['Axis Bank', ['Tran Date', 'Chq No', 'Particulars', 'Withdrawal', 'Deposit', 'Balance', 'Branch Code']],
    ['Indian Bank', ['Date', 'Particulars', 'Chq No', 'Withdrawals', 'Deposits', 'Balance']],
  ] as const;
  const fields: Record<string, string> = {
    'S No.': '1', 'Branch Code': '9900', 'Date': '03/04/26', 'Tran Date': '03/04/2026',
    'Txn Date': '03 Apr 2026', 'Transaction Date': '03/04/2026', 'Value Date': '04/04/2026', 'Value Dt': '04/04/26',
    'Chq No': '001234', 'Chq./Ref.No.': '001234', 'Ref No./Cheque No.': '001234', 'Cheque Number': '001234',
    'Description': 'Metro', 'Narration': 'Metro', 'Transaction Remarks': 'Metro', 'Particulars': 'Metro',
    'Withdrawal': '30.25', 'Withdrawal Amt.': '30.25', 'Withdrawal Amount': '30.25', 'Withdrawals': '30.25', 'Debit': '30.25',
    'Balance': '10.25 Dr', 'Closing Balance': '-10.25',
  };

  it.each(layouts)('extracts %s columns from a synthetic PDF and carries them to the next page', async (bank, headings) => {
    const cells: { x: number; y: number; text: string }[] = [{ x: 15, y: 760, text: bank }];
    headings.forEach((text, i) => {
      const x = 15 + i * 118;
      cells.push({ x, y: 720, text });
      if (fields[text]) cells.push({ x, y: 700, text: fields[text]! });
      if (fields[text] === 'Metro') cells.push({ x, y: 688, text: 'Rail pass' });
    });
    const task = pdfjs.getDocument({ data: statementPdf(cells), useWorkerFetch: false });
    try {
      const page = await (await task.promise).getPage(1);
      const items = (await page.getTextContent()).items.flatMap(item => 'str' in item ? [item] : []);
      const context = {};
      const rows = parsePdfPageItems(items, 'demo.pdf', 1, '', context);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        bankName: bank, layout: { name: bank }, date: '2026-04-03', chequeNo: '001234',
        particulars: 'Metro Rail pass', balance: -10.25, drCr: 'DR', withdrawals: 30.25, deposits: 0,
      });
      if (headings.some(h => h.startsWith('Value'))) expect(rows[0]?.valueDate).toBe('2026-04-04');
      const next = items.filter(item => item.transform[5] <= 700);
      expect(parsePdfPageItems(next, 'demo.pdf', 2, '', context)[0]).toMatchObject({
        sourcePage: 2, date: '2026-04-03', withdrawals: 30.25, balance: -10.25,
      });
    } finally {
      await task.destroy();
    }
  });
});

it('maps stacked SBI headings and keeps the transaction direction separate from a debit balance', () => {
  const lines = [
    ['Txn', 'Value', 'Description', 'Ref No', 'Debit', 'Credit', 'Balance'],
    ['Date', 'Date', '', 'Cheque No', '', '', ''],
    ['12 Jan 2026', '13 Jan 2026', 'Interest', '00098', '', '25.50', '100.00 Dr'],
  ];
  const items = lines.flatMap((line, y) => line.map((str, x) => ({ str, transform: [1, 0, 0, 1, x * 95, 720 - 12 * y] })));
  expect(parsePdfPageItems(items, 'stacked.pdf', 1, '')).toMatchObject([{
    layout: { name: 'State Bank of India' }, date: '2026-01-12', valueDate: '2026-01-13',
    bankName: '', drCr: 'CR', deposits: 25.5, withdrawals: 0, balance: -100, chequeNo: '00098',
  }]);
});

it('keeps unknown layouts on the general parser even if a merchant contains a bank name', () => {
  const lines = [
    ['Date', 'Particulars', 'Withdrawals', 'Deposits', 'Balance'],
    ['12 Jan 2026', 'Indian Bank transfer', '120', '', '880.00 Cr'],
  ];
  const items = lines.flatMap((line, y) => line.map((str, x) => ({ str, transform: [1, 0, 0, 1, x * 95, 720 - 12 * y] })));
  const rows = parsePdfPageItems(items, 'unknown.pdf', 1, '');
  expect(rows[0]?.layout).toBeUndefined();
  expect(rows[0]).toMatchObject({ bankName: '', drCr: 'DR', deposits: 0, withdrawals: 120, balance: 880 });
});

it('filters dated footer counters and repeated statement periods before mapping OCR', () => {
  const text = [
    '01-Nov-2026 - 30-Nov-2026',
    '01 Dec 2026, 10:25 Page1 of 5',
    '01 Dec 2026, 10:25 Page 2 of 5',
    '01 Dec 2026, 10:25 Pagel of 5',
    '01-Nov-2026 UPI/SHOP 25.00 100.00',
  ].join('\n');
  expect(countPdfDateOccurrences(text)).toBe(1);
  expect(parsePdfOcrPage([], text, 'sample.pdf', 1, '', 200)).toHaveLength(1);
});

it.each([true, false])('uses exact balance movements across pages, reverse=%s', reverse => {
  const rows = [
    ...parsePdfStatementText('01-Nov-2026 Purchase DR 50.00 900.00', 'x'),
    ...parsePdfStatementText('02-Nov-2026 NEFT 10.25 910.25\n03-Nov-2026 SHOP 5.00 905.25\n04-Nov-2026 Other 13.00 945.00', 'x'),
  ];
  rows.forEach((row, i) => { row.sourcePage = i ? 2 : 1; });
  reconcileDirections(reverse ? [...rows].reverse() : rows);
  expect(rows[1]).toMatchObject({ drCr: 'CR', deposits: 10.25, withdrawals: 0 });
  expect(rows[2]).toMatchObject({ drCr: 'DR', deposits: 0, withdrawals: 5 });
  expect(rows[1]?.directionUncertain).toBeUndefined();
  expect(rows[3]?.directionUncertain).toBe(true);
});

it('reconstructs Tesseract word boxes without headings and drops a dated page counter', () => {
  const lines = [
    '01-Nov-2026 - 30-Nov-2026',
    '01/11/2026 SHOP DR 50.00 950.00',
    '02/11/2026 NEFT 25.00 975.00',
    '01/12/2026 Page 1 of 5',
  ];
  const blocks = lines.flatMap((line, y) => line.split(' ').map((text, x) => ({
    text, bounding_box: { x: x * 120, y: y * 60, width: 90, height: 20 },
  })));
  const rows = parsePdfOcrPage(blocks, blocks.map(b => b.text).join('\n'), 'x', 1, '', 200);
  reconcileDirections(rows);
  expect(rows.map(row => [row.drCr, row.amount])).toEqual([['DR', 50], ['CR', 25]]);
});
