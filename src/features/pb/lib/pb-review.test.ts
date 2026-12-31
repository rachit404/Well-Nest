import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { pbExcelFilename } from './pb-filename';
import { pbWorkbook } from './pb-export';
import { parsePdfStatementText } from './pb-parser';
import { readStatement, suggestCategory, summarizeRows } from './pb-review';

const rows = parsePdfStatementText([
  '03/01/2026 Metro DR 30.25 12769.00',
  '01/01/2026 Salary CR 12000.00 13000.00',
  '02/01/2026 Cafe DR 200.75 12799.25',
].join('\n'), 'demo.pdf').map(row => ({ ...row, category: suggestCategory(row) }));

describe('local review', () => {
  it('names exports from the included dates without reordering the statement', () => {
    expect(pbExcelFilename(rows)).toBe('PB-2026-01-01_to_2026-01-03.xlsx');
    expect(pbExcelFilename(rows.slice(0, 1))).toBe('PB-2026-01-03.xlsx');
    expect(pbExcelFilename([], new Date('2026-12-31Z'))).toBe('PB-2026-12-31.xlsx');
  });

  it('preserves the workbook layout, numeric amounts and literal text', () => {
    const { workbook } = pbWorkbook([{ ...rows[0]!, particulars: '=1+1' }]);
    const sheet = XLSX.read(XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })).Sheets.PB!;
    expect(sheet['!ref']).toBe('A1:K2');
    expect(sheet.D2).toMatchObject({ t: 's', v: '=1+1' });
    expect(sheet.E2).toMatchObject({ t: 'n', v: 30.25 });
    expect(sheet.H2.v).toBe(12769);
  });

  it('groups categories by direction and totals in paise', () => {
    expect(summarizeRows(rows)).toEqual({
      incoming: 12000, outgoing: 231, net: 11769,
      groups: [['CR · Salary', 1200000], ['DR · Food', 20075], ['DR · Travel', 3025]],
    });
    expect(suggestCategory({ ...rows[0]!, particulars: 'UNKNOWN' })).toBe('Uncategorized');
  });

  it('rejects unrelated files before loading the PDF worker', async () => {
    await expect(readStatement(new File(['test'], 'a.txt'), () => {})).rejects.toThrow('PDF');
  });
});

it('reads a Word statement table with blank debit cells', async () => {
  const { parseWordTable } = await import('./pb-word');
  const entries = parseWordTable([
    ['Date', 'Description', 'Debit', 'Credit', 'Balance'],
    ['02/01/2026', 'Salary', '', '12000', '13000'],
  ], 'bank.docx');
  expect(entries).toMatchObject([{ date: '2026-01-02', deposits: 12000, withdrawals: 0, sourcePage: null }]);
});

it('reads a Word 97 text piece from a binary DOC container', async () => {
  const text = '01/01/2026 Salary CR 12000.00 13000.00';
  const word = Buffer.alloc(1024);
  word.writeUInt32LE(text.length, 76);
  word.write(text, 512);
  const table = Buffer.alloc(21);
  table[0] = 2;
  table.writeUInt32LE(16, 1);
  table.writeUInt32LE(text.length, 9);
  table.writeUInt32LE(0x40000000 + 1024, 15);
  const archive = XLSX.CFB.utils.cfb_new();
  XLSX.CFB.utils.cfb_add(archive, 'WordDocument', word);
  XLSX.CFB.utils.cfb_add(archive, '0Table', table);
  const file = new File([XLSX.CFB.write(archive, { type: 'buffer' })], 'salary.doc');
  const { rows } = await readStatement(file, () => {});
  expect(rows).toMatchObject([{ deposits: 12000, balance: 13000 }]);
});
