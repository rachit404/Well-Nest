import * as XLSX from 'xlsx';
import { DomainError } from '@/lib/errors/domain-error';

export const MAX_TRANSACTION_IMPORT_BYTES = 500_000;

/**
 * Converts the first worksheet of an uploaded .xlsx workbook into CSV text
 * so it can go through the exact same validation, preview, and duplicate checks.
 */
export function xlsxBufferToCsv(bytes: ArrayBuffer): string {
  if (bytes.byteLength === 0) throw new DomainError('The spreadsheet is empty.');
  if (bytes.byteLength > MAX_TRANSACTION_IMPORT_BYTES) {
    throw new DomainError('Keep spreadsheet files under 500 KB.');
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(bytes, { type: 'array', raw: false });
  } catch {
    throw new DomainError('Could not read that .xlsx file. Check that it is a valid workbook.');
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) throw new DomainError('The workbook has no sheets.');
  const sheet = workbook.Sheets[firstSheetName];
  if (!sheet) throw new DomainError('The first sheet could not be read.');

  return XLSX.utils.sheet_to_csv(sheet, { blankrows: false });
}
