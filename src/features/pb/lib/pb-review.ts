import { parsePdfPageItems, type ParsedRow } from './pb-parser';

type ReadOptions = {
  signal?: AbortSignal;
  password?: (retry: boolean) => Promise<string | null>;
};

export async function readStatement(file: File, progress: (page: number, total: number, scanning?: boolean) => void,
  { signal = new AbortController().signal, password }: ReadOptions = {}) {
  if (!/\.(pdf|docx?)$/i.test(file.name) || !file.size || file.size > 15 * 1024 * 1024) {
    throw new Error('Choose a non-empty PDF, DOC or DOCX up to 15 MB.');
  }
  if (/\.docx?$/i.test(file.name)) {
    const { readWordStatement } = await import('./pb-word');
    return { rows: await readWordStatement(file), emptyPages: [], scannedPages: [] };
  }
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  const task = pdf.getDocument({ data: await file.arrayBuffer(), useWorkerFetch: false });
  if (password) {
    task.onPassword = async (reply: (password: string | Error) => void, reason: number) => {
      const value = await password(reason === pdf.PasswordResponses.INCORRECT_PASSWORD);
      reply(value ?? new Error('Cancelled'));
    };
  }
  const context = {};
  const rows: ParsedRow[] = [];
  const emptyPages: number[] = [];
  const scannedPages: number[] = [];
  let scanner: Awaited<ReturnType<typeof import('./pb-scanner').startScanner>> | undefined;
  const cancel = () => { void task.destroy(); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    signal.throwIfAborted();
    const doc = await task.promise;
    if (doc.numPages > 250) throw new Error('Choose a PDF with at most 250 pages.');
    for (let number = 1; number <= doc.numPages; number++) {
      signal.throwIfAborted();
      progress(number, doc.numPages);
      const page = await doc.getPage(number);
      const content = await page.getTextContent();
      const items = content.items.flatMap(item => 'str' in item ? [item] : []);
      let parsed = parsePdfPageItems(items, file.name, number, '', context);
      if (!parsed.length) {
        progress(number, doc.numPages, true);
        try {
          const { startScanner } = await import('./pb-scanner');
          scanner ??= await startScanner(signal, context);
          parsed = await scanner.scan(page, file.name);
          if (parsed.length) scannedPages.push(number);
        } catch {
          signal.throwIfAborted();
          // A scan failure must not discard readable pages in the same statement.
        }
      }
      if (!parsed.length) emptyPages.push(number);
      rows.push(...parsed);
      page.cleanup();
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    await scanner?.close();
    if (!signal.aborted) await task.destroy();
  }
  return { rows, emptyPages, scannedPages };
}

export const categories = ['Uncategorized', 'Salary', 'Interest', 'Refunds', 'Food', 'Travel', 'Shopping', 'Bills', 'Rent', 'Transfers', 'Other'];

export function suggestCategory(row: ParsedRow) {
  const description = row.particulars;
  if (/\b(?:self[\s/-]+transfer|own[\s/-]+account|transfer[\s/-]+to[\s/-]+self)\b/i.test(description)) return 'Transfers';
  if (row.drCr === 'CR') {
    if (/\b(salary|payroll)\b/i.test(description)) return 'Salary';
    if (/\binterest\b/i.test(description)) return 'Interest';
    if (/\b(refund|reversal)\b/i.test(description)) return 'Refunds';
  } else {
    if (/\b(swiggy|zomato|restaurant|cafe|groceries)\b/i.test(description)) return 'Food';
    if (/\b(uber|ola|irctc|metro|fuel)\b/i.test(description)) return 'Travel';
    if (/\b(amazon|flipkart|myntra)\b/i.test(description)) return 'Shopping';
    if (/\b(electricity|broadband|recharge)\b/i.test(description)) return 'Bills';
    if (/\brent\b/i.test(description)) return 'Rent';
  }
  return 'Uncategorized';
}

export type ReviewRow = ParsedRow & { category: string };

export function summarizeRows(rows: ReviewRow[]) {
  let incoming = 0;
  let outgoing = 0;
  const groups = new Map<string, number>();
  for (const row of rows) {
    incoming += Math.round(row.deposits * 100);
    outgoing += Math.round(row.withdrawals * 100);
    const key = row.drCr + ' · ' + row.category;
    groups.set(key, (groups.get(key) ?? 0) + Math.round(row.amount * 100));
  }
  return { incoming: incoming / 100, outgoing: outgoing / 100, net: (incoming - outgoing) / 100,
    groups: [...groups].sort((a, b) => b[1] - a[1]) };
}
