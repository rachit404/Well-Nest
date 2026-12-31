import { identifyLayout, type BankLayout, type StatementContext } from './pb-templates';
import type { PbEntryRecord } from '@/features/pb/types/pb.types';
import { isValidIsoDate } from '@/lib/time/zoned-date';

export type ParsedRow = Omit<
  PbEntryRecord,
  'id' | 'userId' | 'accountId' | 'duplicateKey' | 'isOverlap' | 'createdAt' | 'updatedAt'
> & { missingBalance?: boolean; valueDate?: string; layout?: BankLayout };

const monthNumbers: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

const pdfDatePattern =
  /\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}[-\s/.,]+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[-\s/.,]+\d{2,4})\b/i;

export type PdfTextItem = {
  str: string;
  transform: readonly number[];
  width?: number;
};

export type OcrTextBlock = {
  text: string;
  bounding_box?: {
    x: number;
    y: number;
    width: number;
    height: number;
  } | null;
};

export type StatementColumn =
  | 'valueDate'
  | 'serial'
  | 'branch'
  | 'date'
  | 'chequeNo'
  | 'bankName'
  | 'particulars'
  | 'withdrawals'
  | 'deposits'
  | 'drCr'
  | 'balance'
  | 'amount'
  | 'tds'
  | 'netAmount';

export type OcrColumnLayout = Map<StatementColumn, number>;

function toIsoDate(value: string): string | null {
  const clean = value.replace(/,/g, '').trim();
  let match = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (match) {
    const [, year, month, day] = match;
    const isoDate = `${year}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}`;
    return isValidIsoDate(isoDate) ? isoDate : null;
  }
  match = clean.match(/^(\d{1,2})[-\s/.,]+([A-Za-z]{3,9})[-\s/.,]+(\d{2,4})$/);
  if (match) {
    const [, day, monthName, year] = match;
    const month = monthNumbers[monthName!.toLowerCase()];
    if (!month) return null;
    const fullYear = year!.length === 2 ? `20${year}` : year!;
    const isoDate = `${fullYear}-${month}-${day!.padStart(2, '0')}`;
    return isValidIsoDate(isoDate) ? isoDate : null;
  }
  match = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  const fullYear = year!.length === 2 ? `20${year}` : year!;
  const isoDate = `${fullYear}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}`;
  return isValidIsoDate(isoDate) ? isoDate : null;
}

export function countPdfDateOccurrences(text: string): number {
  const datePattern = new RegExp(pdfDatePattern.source, 'gi');
  return [...text.matchAll(datePattern)].filter((match) => toIsoDate(match[0]) !== null).length;
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z]/g, '');
}

function headerColumn(value: string): StatementColumn | null {
  const header = normalizeHeader(value);
  if (/^(date|txndate|transactiondate|valuedate)$/.test(header)) return 'date';
  if (/^(chq|cheque|chque|chequeno|chqno|chqueno|chequenumber)$/.test(header)) return 'chequeNo';
  if (/^(bank|bankname)$/.test(header)) return 'bankName';
  if (/^(particular|particulars|description|narration|remarks)$/.test(header)) return 'particulars';
  if (/^(withdrawal|withdrawals|withdrawl|withdrawls|debit|debits)$/.test(header)) return 'withdrawals';
  if (/^(deposit|deposits|credit|credits)$/.test(header)) return 'deposits';
  if (/^(drcr|debitcredit|type)$/.test(header)) return 'drCr';
  if (/^(balance|closingbalance)$/.test(header)) return 'balance';
  if (/^(amount|transactionamount)$/.test(header)) return 'amount';
  if (/^(tds|taxdeducted|tax)$/.test(header)) return 'tds';
  if (/^(net|netamount|netamt)$/.test(header)) return 'netAmount';
  return null;
}

function groupItems(items: PdfTextItem[]): Array<{ y: number; items: PdfTextItem[] }> {
  const sorted = items
    .filter((item) => item.str.trim() && item.transform.length >= 6)
    .slice()
    .sort((a, b) => b.transform[5]! - a.transform[5]! || a.transform[4]! - b.transform[4]!);

  const lines: Array<{ y: number; items: PdfTextItem[] }> = [];
  for (const item of sorted) {
    const y = item.transform[5]!;
    let line = lines.find((candidate) => Math.abs(candidate.y - y) <= 3.5);
    if (!line) {
      line = { y, items: [] };
      lines.push(line);
    }
    line.items.push(item);
  }
  return lines
    .map((line) => ({ ...line, items: line.items.sort((a, b) => a.transform[4]! - b.transform[4]!) }))
    .sort((a, b) => b.y - a.y);
}

function parseMoney(value: string): number {
  const normalized = value.replace(/[^\d.-]/g, '');
  const amount = Number(normalized);
  return Number.isFinite(amount) ? Math.abs(amount) : 0;
}

function parseStatementHeader(items: PdfTextItem[]): Map<StatementColumn, number> | null {
  const columns = new Map<StatementColumn, number>();
  for (const item of items) {
    const column = headerColumn(item.str);
    if (column && !columns.has(column)) columns.set(column, item.transform[4]! + (item.width ?? 0) / 2);
  }

  return columns.has('date') &&
    (columns.has('particulars') || columns.has('withdrawals') || columns.has('deposits') || columns.has('amount'))
    ? columns
    : null;
}

const ocrHeaderAliases = [
  'transactiondate',
  'chequenumber',
  'closingbalance',
  'withdrawals',
  'withdrawls',
  'transactionamount',
  'particulars',
  'description',
  'narration',
  'remarks',
  'chequeno',
  'chqueno',
  'cheque',
  'chque',
  'chqno',
  'txndate',
  'valuedate',
  'bankname',
  'debitcredit',
  'withdrawal',
  'withdrawl',
  'deposits',
  'deposit',
  'credits',
  'credit',
  'debits',
  'debit',
  'balance',
  'amount',
  'netamount',
  'netamt',
  'tds',
  'taxdeducted',
  'date',
  'bank',
  'drcr',
  'chq',
  'no',
  'net',
  'tax',
].sort((a, b) => b.length - a.length);

function splitOcrHeader(text: string): string[] | null {
  const normalized = normalizeHeader(text);
  if (!normalized) return null;

  const segments: string[][] = Array.from({ length: normalized.length + 1 }, () => []);
  segments[normalized.length] = [];
  for (let position = normalized.length - 1; position >= 0; position -= 1) {
    const alias = ocrHeaderAliases.find((candidate) => normalized.startsWith(candidate, position));
    if (alias && (position + alias.length === normalized.length || segments[position + alias.length]!.length > 0)) {
      segments[position] = [alias, ...segments[position + alias.length]!];
    }
  }
  return segments[0]!.length > 0 ? segments[0]! : null;
}

function getColumnValues(
  items: PdfTextItem[],
  columns: Map<StatementColumn, number>,
): Map<StatementColumn, string> {
  const orderedColumns = [...columns.entries()].sort((a, b) => a[1] - b[1]);
  const values = new Map<StatementColumn, string[]>();

  for (const item of items) {
    const x = item.transform[4]!;
    let closest: StatementColumn | undefined;
    let closestDistance = Number.POSITIVE_INFINITY;
    for (const [column, center] of orderedColumns) {
      const distance = Math.abs(center - x);
      if (distance < closestDistance) {
        closest = column;
        closestDistance = distance;
      }
    }
    if (closest) values.set(closest, [...(values.get(closest) ?? []), item.str.trim()]);
  }

  return new Map(
    [...values.entries()].map(([column, parts]) => [
      column,
      parts.filter(Boolean).join(' ').trim(),
    ]),
  );
}

function parseRowsWithColumns(
  items: PdfTextItem[],
  columns: Map<StatementColumn, number>,
  sourceFileName: string,
  sourcePage: number,
  fallbackBankName: string,
  headerLine?: { y: number; items: PdfTextItem[] },
  layout?: BankLayout,
): ParsedRow[] {
  const rows: ParsedRow[] = [];
  let previousY = Infinity;
  for (const line of groupItems(items)) {
    if (headerLine && line.y >= headerLine.y) continue;
    const cells = getColumnValues(line.items, columns);
    const date = toIsoDate(cells.get('date') ?? '');
    const previous = rows.at(-1);
    if (!date && layout && previous && cells.size === 1 && cells.has('particulars') && previousY - line.y <= 18) {
      const continuation = cells.get('particulars')!;
      if (!/^(page\b|opening balance|closing balance|total\b|statement summary|end of)/i.test(continuation)) {
        previous.particulars = [previous.particulars === 'Bank transaction' ? '' : previous.particulars, continuation].filter(Boolean).join(' ');
        previousY = line.y;
      }
      continue;
    }
    if (!date) continue;
    const hasMoneyValue = (['withdrawals', 'deposits', 'balance', 'amount', 'tds', 'netAmount'] as const)
      .some((column) => /\d/.test(cells.get(column) ?? ''));
    if (!hasMoneyValue) continue;

    const withdrawals = parseMoney(cells.get('withdrawals') ?? '');
    const deposits = parseMoney(cells.get('deposits') ?? '');
    const amount =
      parseMoney(cells.get('amount') ?? '') ||
      (withdrawals > 0 ? withdrawals : deposits);
    const tds = parseMoney(cells.get('tds') ?? '');
    const direction = (cells.get('drCr') ?? line.items.map((item) => item.str).join(' ')).toUpperCase();
    // A balance marked CR does not turn a withdrawal into a credit.
    const drCr = withdrawals > 0 ? 'DR' : deposits > 0 || /\bCR\b|CREDIT/.test(direction) ? 'CR' : 'DR';
    const valueDate = toIsoDate(cells.get('valueDate') ?? '');
    previousY = line.y;

    rows.push({
      date,
      ...(layout && { layout }),
      ...(valueDate && { valueDate }),
      chequeNo: cells.get('chequeNo') ?? '',
      bankName: cells.get('bankName') || fallbackBankName,
      particulars: cells.get('particulars') || 'Bank transaction',
      withdrawals: withdrawals || (drCr === 'DR' ? amount : 0),
      deposits: deposits || (drCr === 'CR' ? amount : 0),
      drCr,
      balance: parseAmount(cells.get('balance') ?? ''),
      ...(!/\d/.test(cells.get('balance') ?? '') && { missingBalance: true }),
      amount,
      tds,
      netAmount: parseMoney(cells.get('netAmount') ?? '') || Math.max(amount - tds, 0),
      sourceFileName,
      sourcePage,
    });
  }
  return rows;
}

export function parsePdfPageItems(
  items: PdfTextItem[],
  sourceFileName: string,
  sourcePage: number,
  fallbackBankName: string,
  context?: StatementContext,
): ParsedRow[] {
  const lines = groupItems(items);
  let title = '';
  for (const [index, line] of lines.entries()) {
    let layout = identifyLayout(line.items, title);
    let headerEnd = line;
    const next = lines[index + 1];
    // Stacked headings such as "Txn" above "Date" share a column, not a line.
    if (!layout && next && line.y - next.y <= 18 &&
        line.items.some(item => /txn|value|transaction|withdrawal/i.test(item.str)) &&
        !next.items.some(item => /\d/.test(item.str))) {
      const combined = [...line.items];
      for (const item of next.items) {
        const column = combined.findIndex(top => Math.abs(top.transform[4]! - item.transform[4]!) <= 8);
        if (column < 0) combined.push(item);
        else {
          const top = combined[column]!;
          combined[column] = { ...top, str: top.str + ' ' + item.str };
        }
      }
      layout = identifyLayout(combined.sort((a, b) => a.transform[4]! - b.transform[4]!), title);
      if (layout) headerEnd = next;
    }
    if (!layout) {
      if (title.length < 500 && !line.items.some(item => pdfDatePattern.test(item.str))) {
        title += ' ' + line.items.map(item => item.str).join(' ');
      }
      continue;
    }
    if (context) context.layout = layout;
    return parseRowsWithColumns(items, layout.columns, sourceFileName, sourcePage,
      fallbackBankName || layout.bankName, headerEnd, layout);
  }
  const headerLine = lines.find((line) => parseStatementHeader(line.items) !== null);
  if (!headerLine && context?.layout) {
    const layout = context.layout;
    const rows = parseRowsWithColumns(items, layout.columns, sourceFileName, sourcePage,
      fallbackBankName || layout.bankName, undefined, layout);
    if (rows.length) return rows;
  }
  const columns = headerLine ? parseStatementHeader(headerLine.items) : null;

  if (!columns || !headerLine) {
    const pageText = lines.map((line) => line.items.map((item) => item.str).join(' ')).join('\n');
    return parsePdfStatementText(pageText, sourceFileName).map((row) => ({
      ...row,
      bankName: fallbackBankName,
      sourcePage,
    }));
  }

  return parseRowsWithColumns(items, columns, sourceFileName, sourcePage, fallbackBankName, headerLine);
}

function findOcrHeaderLayout(
  blocks: OcrTextBlock[],
  renderDpi: number,
): { columns: OcrColumnLayout; headerBlockTexts: Set<string> } | null {
  const headerCandidates = blocks.flatMap((block) => {
    const box = block.bounding_box;
    if (!box || !block.text.trim()) return [];
    const labels = splitOcrHeader(block.text)?.filter((label) => headerColumn(label));
    if (!labels?.length) return [];
    return [{ block, labels, y: box.y + box.height / 2 }];
  }).sort((a, b) => a.y - b.y);
  const headerClusters: typeof headerCandidates[] = [];
  const headerClusterDistance = Math.max(20, renderDpi * 0.25);
  for (const candidate of headerCandidates) {
    let cluster = headerClusters.at(-1);
    if (!cluster || candidate.y - cluster.at(-1)!.y > headerClusterDistance) {
      cluster = [];
      headerClusters.push(cluster);
    }
    cluster.push(candidate);
  }
  const selectedHeaderCluster = headerClusters.reduce<typeof headerCandidates>(
    (best, cluster) => {
      const bestColumns = new Set(best.flatMap((candidate) =>
        candidate.labels.map((label) => headerColumn(label)).filter(Boolean),
      )).size;
      const clusterColumns = new Set(cluster.flatMap((candidate) =>
        candidate.labels.map((label) => headerColumn(label)).filter(Boolean),
      )).size;
      return clusterColumns > bestColumns ? cluster : best;
    },
    [],
  );
  const scale = 72 / renderDpi;
  const columns = new Map<StatementColumn, number>();
  for (const { labels, block } of selectedHeaderCluster) {
    const box = block.bounding_box!;
    const itemWidth = box.width / labels.length;
    labels.forEach((label, index) => {
      const column = headerColumn(label);
      if (column && !columns.has(column)) {
        columns.set(column, (box.x + (index + 0.5) * itemWidth) * scale);
      }
    });
  }
  const hasRequiredColumns = columns.has('date') &&
    (columns.has('particulars') || columns.has('withdrawals') || columns.has('deposits') || columns.has('amount'));
  if (!hasRequiredColumns) return null;
  return {
    columns,
    headerBlockTexts: new Set(selectedHeaderCluster.map(({ block }) => block.text)),
  };
}

export function getPdfOcrColumnLayout(blocks: OcrTextBlock[], renderDpi: number): OcrColumnLayout | undefined {
  return findOcrHeaderLayout(blocks, renderDpi)?.columns;
}

export function parsePdfOcrPage(
  blocks: OcrTextBlock[],
  pageText: string,
  sourceFileName: string,
  sourcePage: number,
  fallbackBankName: string,
  renderDpi: number,
  inheritedColumnLayout?: OcrColumnLayout,
  context?: StatementContext,
): ParsedRow[] {
  const scale = 72 / renderDpi;
  const positioned = blocks.flatMap(({ text, bounding_box: box }) => box ? [{
    str: text, width: box.width * scale,
    transform: [1, 0, 0, 1, box.x * scale, -(box.y + box.height / 2) * scale],
  }] : []);
  if (positioned.length && (context?.layout || /balance/i.test(pageText))) {
    const rows = parsePdfPageItems(positioned, sourceFileName, sourcePage, fallbackBankName, context);
    if (rows[0]?.layout) return rows;
  }
  const headerLayout = findOcrHeaderLayout(blocks, renderDpi);
  const columnLayout = headerLayout && (
    !inheritedColumnLayout || headerLayout.columns.size >= inheritedColumnLayout.size
  )
    ? headerLayout.columns
    : inheritedColumnLayout;
  const headerBlockTexts = headerLayout?.headerBlockTexts ?? new Set<string>();
  const items = blocks.flatMap((block) => {
      const box = block.bounding_box;
      if (!box || !block.text.trim() || headerBlockTexts.has(block.text)) return [];
      const words = [...block.text.matchAll(/\S+/g)];
      return words.map((word) => {
        const start = word.index ?? 0;
        const wordWidth = (word[0].length / block.text.length) * box.width;
        const centerX = box.x + ((start + word[0].length / 2) / block.text.length) * box.width;
        return {
          str: word[0],
          transform: [1, 0, 0, 1, centerX * scale, -(box.y + box.height / 2) * scale],
          width: wordWidth * scale,
        };
      });
    });

  const hasUnpositionedText = blocks.some((block) => block.text.trim() && !block.bounding_box);
  if (items.length === 0 || hasUnpositionedText || !columnLayout) {
    return parsePdfStatementText(pageText, sourceFileName).map((row) => ({
      ...row,
      bankName: fallbackBankName,
      sourcePage,
    }));
  }
  return parseRowsWithColumns(items, columnLayout, sourceFileName, sourcePage, fallbackBankName);
}

function parseAmount(value: string): number {
  const negative = /dr\.?$/i.test(value.trim()) || value.includes('-') || (value.includes('(') && value.includes(')'));
  const normalized = value.replace(/[^\d.]/g, '');
  const amount = Number(normalized);
  return Number.isFinite(amount) ? (negative ? -amount : amount) : 0;
}

function extractAmounts(line: string): number[] {
  const matches = line.match(/(?:₹|INR)?\s*-?\(?[\d][\d,]*(?:\.\d{1,2})?\)?/gi) ?? [];
  return matches
    .map((value) => parseAmount(value))
    .filter(Number.isFinite);
}

export function parsePdfStatementText(text: string, sourceFileName: string): ParsedRow[] {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const rows: ParsedRow[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]!;
    const dateMatch = line.match(pdfDatePattern);
    if (!dateMatch) continue;

    const date = toIsoDate(dateMatch[0]);
    if (!date) continue;

    const upper = line.toUpperCase();
    const afterDate = line.slice((dateMatch.index ?? 0) + dateMatch[0].length).trim();
    const chequeMatch = afterDate.match(/^\s*(\d{5,}|[A-Z]?\d{5,})\b/);
    const chequeNo = chequeMatch?.[1] ?? '';
    const withoutCheque = chequeNo ? afterDate.slice(chequeMatch![0].length).trim() : afterDate;
    const amounts = extractAmounts(withoutCheque);
    if (amounts.length === 0) continue;

    const drCr = /\bCR\b|CREDIT/i.test(upper) ? 'CR' : 'DR';
    const balance = amounts.length > 1 ? amounts.at(-1)! : 0;
    const amountCandidates = amounts.length > 1 ? amounts.slice(0, -1) : amounts;
    const amount = Math.abs(amountCandidates.at(-1) ?? 0);
    const withdrawals = drCr === 'DR' ? amount : 0;
    const deposits = drCr === 'CR' ? amount : 0;
    const particulars = withoutCheque
      .replace(/(?:₹|INR)?\s*-?\(?[\d][\d,]*(?:\.\d{1,2})?\)?/gi, ' ')
      .replace(/\b(DR|CR|CREDIT|DEBIT)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    rows.push({
      bankName: '',
      date,
      chequeNo,
      particulars: particulars || 'Bank transaction',
      withdrawals,
      deposits,
      drCr,
      balance,
      ...(amounts.length < 2 && { missingBalance: true }),
      amount,
      tds: 0,
      netAmount: Math.max(amount - 0, 0),
      sourceFileName,
      sourcePage: null,
    });
  }

  return rows;
}
