import { identifyLayout, type BankLayout, type StatementContext } from './pb-templates';
import type { PbEntryRecord } from '@/features/pb/types/pb.types';
import { isValidIsoDate } from '@/lib/time/zoned-date';

export type ParsedRow = Omit<
  PbEntryRecord,
  'id' | 'userId' | 'accountId' | 'duplicateKey' | 'isOverlap' | 'createdAt' | 'updatedAt'
> & { directionUncertain?: boolean; ambiguousAmount?: boolean; openingBalance?: number;
  missingBalance?: boolean; valueDate?: string; layout?: BankLayout };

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

function isPageMetadata(line: string) {
  // Printed page counters, generation timestamps and repeated statement periods.
  if (/\b(?:page|pg)\.?\s*(?:no\.?)?\s*[:#-]?\s*[\dIl|]*\s*(?:of|\/)\s*\d+|\bpage\s*(?:no\.?)?\s*[:#-]?\s*\d+\s*$|\b(?:statement\s+period|generated\s+on|printed\s+on)\b/i.test(line)) return true;
  const dates = line.match(new RegExp(pdfDatePattern.source, 'gi'));
  if (!dates || dates.length < 2) return false;
  const range = new RegExp(pdfDatePattern.source + '\\s*(?:[-–—]|to|through|till)\\s*' + pdfDatePattern.source, 'i');
  if (range.test(line)) return true;
  const rest = line.replace(new RegExp(pdfDatePattern.source, 'gi'), '').replace(/\b(?:from|to|through|till)\b/gi, '');
  return !/[a-z0-9]/i.test(rest);
}

// Only resolve ambiguous rows when the entire movement agrees to the paise.
export function reconcileDirections(rows: ParsedRow[]) {
  if (!rows.length) return;
  const ordered = rows[0]!.date > rows.at(-1)!.date ? [...rows].reverse() : rows;
  for (let i = 0; i < ordered.length; i++) {
    const row = ordered[i]!;
    const prev = ordered[i - 1];
    if (!row.directionUncertain || !row.amount || row.missingBalance) continue;
    if (prev && (prev.missingBalance ||
        row.date < prev.date || row.sourceFileName !== prev.sourceFileName ||
        (row.sourcePage && prev.sourcePage && Math.abs(row.sourcePage - prev.sourcePage) > 1))) continue;
    const before = prev?.balance ?? row.openingBalance;
    if (before === undefined) continue;
    const delta = Math.round(row.balance * 100) - Math.round(before * 100);
    if (!delta || Math.abs(delta) !== Math.round(row.amount * 100)) continue;
    row.drCr = delta > 0 ? 'CR' : 'DR';
    row.deposits = delta > 0 ? row.amount : 0;
    row.withdrawals = delta < 0 ? row.amount : 0;
    delete row.directionUncertain;
  }
}

function readDirection(text: string) {
  if (/(?:\b|\d)(?:dr|debit)\b(?!\s+card)/i.test(text) || /(?:^|\s)-\s*\d/.test(text)) return 'DR';
  if (/(?:\b|\d)(?:cr|credit)\b(?!\s+card)/i.test(text) || /(?:^|\s)\+\s*\d/.test(text)) return 'CR';
}

export function countPdfDateOccurrences(text: string): number {
  const datePattern = new RegExp(pdfDatePattern.source, 'gi');
  return [...text.split('\n').filter(line => !isPageMetadata(line)).join('\n').matchAll(datePattern)].filter((match) => toIsoDate(match[0]) !== null).length;
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z]/g, '');
}

function headerColumn(value: string): StatementColumn | null {
  const header = normalizeHeader(value);
  if (/^(date|txndate|transactiondate|valuedate)$/.test(header)) return 'date';
  if (/^(chq|cheque|chque|chequeno|chqno|chqueno|chequenumber|chqref|chqrefno|reference|refno|utr)$/.test(header)) return 'chequeNo';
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

// Accept either a transaction header or a dated posting on a continuation page.
// A statement period, page counter or balance summary alone isn't a posting.
function hasTransactionLines(lines: string[]) {
  return lines.some(line => {
    if (isPageMetadata(line)) return false;
    if (/\b(?:date|txnDate|tranDate|postingDate)\b/i.test(line) &&
        /\b(?:balance|debits?|credits?|withdrawa?ls?|deposits?|amount|money (?:in|out))\b/i.test(line) &&
        /\b(?:description|details|remarks|particulars|narration|withdrawa?ls?|debit|deposits?|credit|amount)\b/i.test(line)) return true;
    const match = line.match(pdfDatePattern);
    if (!match || !toIsoDate(match[0])) return false;
    const tail = line.slice(match.index! + match[0].length).replace(pdfDatePattern, '');
    return /(?:^|\s|[₹$£€(+-])\d[\d,]*\.\d{1,2}(?:\b|cr|dr)/i.test(tail) ||
      /\b(?:cr|dr|debit|credit)\b/i.test(tail) && /\d/.test(tail) ||
      /(?:^|\s)[\d,]+\s+[\d,]+\s*$/.test(tail);
  });
}

export function hasTransactionTable(items: PdfTextItem[]) {
  return hasTransactionLines(groupItems(items).map(line => line.items.map(item => item.str).join(' ')));
}

function positionedWords(blocks: OcrTextBlock[], scale: number) {
  return blocks.flatMap(({ text, bounding_box: box }) => box ? [{
    str: text, width: box.width * scale,
    transform: [1, 0, 0, 1, box.x * scale, -(box.y + box.height / 2) * scale],
  }] : []);
}

export function hasOcrTransactions(blocks: OcrTextBlock[], text: string, dpi: number) {
  return hasTransactionTable(positionedWords(blocks, 72 / dpi)) || hasTransactionLines(text.split(/\r?\n/));
}

// Validate the entire cell before removing formatting. Never concatenate numeric tokens.
function moneyCell(value = ''): number | undefined {
  const token = value.trim().replace(/^(?:₹|INR|Rs\.?|USD|[$£€])\s*/i, '')
    .replace(/\s*(?:cr|dr)\.?$/i, '').replace(/^([-+])\s+/, '$1');
  if (!token || /^[-–—]+$/.test(token)) return;
  if (!/^(?:[+-]?|\()(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?\)?$/.test(token) ||
      token.startsWith('(') !== token.endsWith(')') || /^\d{10,}$/.test(token)) return NaN;
  const amount = parseAmount(value);
  return Number.isSafeInteger(Math.round(amount * 100)) ? amount : NaN;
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
  'chqrefno',
  'chqref',
  'reference',
  'refno',
  'utr',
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

const moneyColumns = new Set<StatementColumn>(['withdrawals', 'deposits', 'balance', 'amount', 'tds', 'netAmount']);

function getColumnValues(
  items: PdfTextItem[],
  columns: Map<StatementColumn, number>,
  layout?: BankLayout,
): Map<StatementColumn, string> {
  const orderedColumns = [...columns.entries()].sort((a, b) => a[1] - b[1]);
  const values = new Map<StatementColumn, string[]>();

  for (const item of items) {
    const x = item.transform[4]!;
    if (layout) {
      // A wide, right-aligned number can start below the preceding heading.
      const right = x + (item.width ?? 0);
      const money = /\d/.test(item.str) && Number.isFinite(moneyCell(item.str));
      const index = orderedColumns.findIndex(([key], i) => {
        const next = orderedColumns[i + 1]?.[0];
        if (!next) return true;
        const end = layout.bounds.get(key)![1];
        const start = layout.bounds.get(next)![0];
        const boundary = key === 'particulars' ? start - (start - end) * 0.1 : (end + start) / 2;
        if (money && moneyColumns.has(key)) return right <= end + (start - end) * 0.75;
        if (money && moneyColumns.has(next) && right > start && x > end) return false;
        return x < boundary;
      });
      const key = orderedColumns[index]![0];
      values.set(key, [...(values.get(key) ?? []), item.str.trim()]);
      continue;
    }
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
  let openingBalance: number | undefined;
  let previousY = Infinity;
  for (const line of groupItems(items)) {
    if (headerLine && line.y >= headerLine.y) continue;
    if (isPageMetadata(line.items.map(item => item.str).join(' '))) continue;
    const cells = getColumnValues(line.items, columns, layout);
    const dateText = cells.get('date') ?? '';
    const date = toIsoDate(dateText) ?? toIsoDate(dateText.replace(/^\d{1,6}\s+(?=\d)/, ''));
    const previous = rows.at(-1);
    if (!date && !previous && /\b(?:opening balance|balance b\/f)\b/i.test(line.items.map(i => i.str).join(' '))) {
      const opening = moneyCell(cells.get('balance'));
      if (Number.isFinite(opening)) openingBalance = opening;
      continue;
    }
    if (!date && layout && previous && previousY - line.y <= 18 &&
        [...cells.keys()].every(key => key === 'particulars' || key === 'chequeNo')) {
      const continuation = cells.get('particulars');
      if (continuation && !/^(page\b|opening balance|closing balance|total\b|statement summary|end of)/i.test(continuation)) {
        previous.particulars = [previous.particulars === 'Bank transaction' ? '' : previous.particulars, continuation].filter(Boolean).join(' ');
      }
      if (cells.has('chequeNo')) previous.chequeNo += cells.get('chequeNo');
      previousY = line.y;
      continue;
    }
    if (!date) continue;
    const hasMoneyValue = [...cells].some(([key, value]) => moneyColumns.has(key) && /\d/.test(value));
    if (!hasMoneyValue) continue;

    const debit = moneyCell(cells.get('withdrawals'));
    const credit = moneyCell(cells.get('deposits'));
    const single = moneyCell(cells.get('amount'));
    const balance = moneyCell(cells.get('balance'));
    const ambiguous = [debit, credit, single].some(Number.isNaN) || !!(debit && credit);
    const withdrawals = ambiguous ? 0 : Math.abs(debit ?? 0);
    const deposits = ambiguous ? 0 : Math.abs(credit ?? 0);
    const amount = ambiguous ? 0 : Math.abs(single || withdrawals || deposits);
    const tds = Math.abs(moneyCell(cells.get('tds')) || 0);
    const direction = withdrawals > 0 ? 'DR' : deposits > 0 ? 'CR' :
      readDirection(cells.get('drCr') || cells.get('amount') || '');
    const drCr = direction ?? 'DR';
    const valueDate = toIsoDate(cells.get('valueDate') ?? '');
    previousY = line.y;

    rows.push({
      date,
      ...(layout && layout.name !== 'General' && { layout }),
      ...(!previous && openingBalance !== undefined && { openingBalance }),
      ...(ambiguous && { ambiguousAmount: true }),
      ...(!direction && { directionUncertain: true }),
      ...(valueDate && { valueDate }),
      chequeNo: cells.get('chequeNo') ?? '',
      bankName: cells.get('bankName') || fallbackBankName,
      particulars: cells.get('particulars') || 'Bank transaction',
      withdrawals: withdrawals || (drCr === 'DR' ? amount : 0),
      deposits: deposits || (drCr === 'CR' ? amount : 0),
      drCr,
      balance: balance || 0,
      ...(!Number.isFinite(balance) && { missingBalance: true }),
      amount,
      tds,
      netAmount: ambiguous ? 0 : Math.abs(moneyCell(cells.get('netAmount')) || Math.max(amount - tds, 0)),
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
  const positioned = positionedWords(blocks, scale);
  if (positioned.length && (context?.layout || /balance/i.test(pageText))) {
    const pageContext = context ?? {};
    const rows = parsePdfPageItems(positioned, sourceFileName, sourcePage, fallbackBankName, pageContext);
    if (pageContext.layout && rows.length) return rows;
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
    // Tesseract can emit one word per line even for complete tabular rows.
    if (positioned.length && !hasUnpositionedText) {
      const rows = parsePdfPageItems(positioned, sourceFileName, sourcePage, fallbackBankName, context);
      if (rows.length) return rows;
    }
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

export function parsePdfStatementText(text: string, sourceFileName: string): ParsedRow[] {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const rows: ParsedRow[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]!;
    if (isPageMetadata(line)) continue;
    const dateMatch = line.match(pdfDatePattern);
    if (!dateMatch) continue;

    const date = toIsoDate(dateMatch[0]);
    if (!date) continue;

    const afterDate = line.slice((dateMatch.index ?? 0) + dateMatch[0].length).trim();
    const chequeMatch = afterDate.match(/^([A-Z]?\d{5,})(?=\s)/);
    const chequeNo = chequeMatch?.[1] ?? '';
    const withoutCheque = chequeNo ? afterDate.slice(chequeMatch![0].length).trim() : afterDate;
    // Without coordinates only consume trailing money fields. Digits in UPI paths,
    // invoice IDs and merchant names are part of the narration.
    const tokens = withoutCheque.split(' ');
    const amounts: number[] = [];
    const markers: string[] = [];
    while (tokens.length) {
      const last = tokens.at(-1)!;
      if (/^(?:dr|cr|debit|credit)\.?$/i.test(last)) markers.unshift(last);
      else if (!/^(?:₹|INR|Rs\.?|USD|[$£€])$/i.test(last)) {
        if (amounts.length === 2) break;
        const value = moneyCell(last);
        if (value === undefined || !Number.isFinite(value)) break;
        amounts.unshift(value);
        if (/[+-]|(?:dr|cr)\.?$/i.test(last)) markers.unshift(last);
      }
      tokens.pop();
    }
    if (!amounts.length) continue;
    const balance = amounts[1] ?? 0;
    const amount = Math.abs(amounts[0]!);
    const direction = readDirection(markers.join(' '));
    const drCr = direction ?? (/\b(?:refund|cashback|interest paid to you)\b/i.test(withoutCheque) ? 'CR' : 'DR');
    const withdrawals = drCr === 'DR' ? amount : 0;
    const deposits = drCr === 'CR' ? amount : 0;
    const particulars = tokens.join(' ');

    rows.push({
      bankName: '',
      date,
      chequeNo,
      particulars: particulars || 'Bank transaction',
      withdrawals,
      deposits,
      drCr,
      balance,
      ...(!direction && { directionUncertain: true }),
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
