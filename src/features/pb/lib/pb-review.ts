import { getPdfOcrColumnLayout, parsePdfOcrPage, parsePdfPageItems, type ParsedRow } from './pb-parser';
import type { LocalOcrPage } from '../services/local-ocr.service';

export type DevOcr = { mode: 'auto' | 'service' | 'tesseract'; force: boolean };

async function readDockerPages(file: File, signal: AbortSignal) {
  const response = await fetch('/api/pb/ocr', {
    method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: file,
    redirect: 'error', mode: 'same-origin', cache: 'no-store', signal,
  });
  if (response.status === 409) throw new Error('Docker OCR cleanup unconfirmed. Check the local OCR dashboard.');
  if (!response.ok) throw new Error('Docker OCR unavailable');
  const { pages, renderDpi }: { pages: LocalOcrPage[]; renderDpi: number } = await response.json();
  const result = new Map<number, ParsedRow[]>();
  const context = {};
  let layout: ReturnType<typeof getPdfOcrColumnLayout>;
  for (const page of pages.sort((a, b) => a.page_number - b.page_number)) {
    layout = getPdfOcrColumnLayout(page.blocks, renderDpi) ?? layout;
    result.set(page.page_number, parsePdfOcrPage(page.blocks, page.text, file.name, page.page_number,
      '', renderDpi, layout, context));
  }
  return result;
}

type ReadOptions = {
  devOcr?: DevOcr;
  signal?: AbortSignal;
  password?: (retry: boolean) => Promise<string | null>;
};

export async function readStatement(file: File, progress: (page: number, total: number, scanning?: string) => void,
  { signal = new AbortController().signal, password, devOcr }: ReadOptions = {}) {
  signal.throwIfAborted();
  if (!/\.(pdf|docx?)$/i.test(file.name) || !file.size || file.size > 15 * 1024 * 1024) {
    throw new Error('Choose a non-empty PDF, DOC or DOCX up to 15 MB.');
  }
  if (/\.docx?$/i.test(file.name)) {
    const { readWordStatement } = await import('./pb-word');
    return { rows: await readWordStatement(file, signal), pageCount: undefined, emptyPages: [], scannedPages: [], notes: [], sources: undefined };
  }
  const pdf = await import('pdfjs-dist');
  // Only the browser needs the bundled worker asset. Node uses PDF.js's legacy worker.
  if (typeof window !== 'undefined') {
    pdf.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  }
  signal.throwIfAborted();
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  const task = pdf.getDocument({ data, useWorkerFetch: false });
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
  const notes: string[] = [];
  const mode = devOcr?.mode ?? 'tesseract';
  let dockerPages: Map<number, ParsedRow[]> | undefined;
  let dockerCount = 0;
  let nativeCount = 0;
  let pageCount = 0;
  let scanner: Awaited<ReturnType<typeof import('./pb-scanner').startScanner>> | undefined;
  let destroying: Promise<void> | undefined;
  const cancel = () => { destroying = task.destroy(); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    signal.throwIfAborted();
    const doc = await task.promise;
    pageCount = doc.numPages;
    if (doc.numPages > 250) throw new Error('Choose a PDF with at most 250 pages.');
    for (let number = 1; number <= doc.numPages; number++) {
      signal.throwIfAborted();
      progress(number, doc.numPages);
      signal.throwIfAborted();
      const page = await doc.getPage(number);
      const content = await page.getTextContent();
      signal.throwIfAborted();
      const items = content.items.flatMap(item => 'str' in item ? [item] : []);
      let parsed = parsePdfPageItems(items, file.name, number, '', context);
      if (!parsed.length || devOcr?.force) {
        if (mode !== 'tesseract' && !dockerPages) {
          progress(number, doc.numPages, 'Docker OCR');
          try {
            dockerPages = await readDockerPages(file, signal);
          } catch (error) {
            signal.throwIfAborted();
            dockerPages = new Map();
            notes.push(error instanceof Error && error.message.startsWith('Docker OCR cleanup')
              ? error.message : 'Docker OCR unavailable. Check the service and sign-in.');
          }
        }
        let scanned = dockerPages?.get(number);
        if (scanned?.length) dockerCount++;
        else if (mode !== 'service') {
          progress(number, doc.numPages, devOcr ? 'Tesseract.js' : undefined);
          try {
            const { startScanner } = await import('./pb-scanner');
            scanner ??= await startScanner(signal, context);
            scanned = await scanner.scan(page, file.name);
          } catch {
            signal.throwIfAborted();
          }
        }
        if (scanned?.length) {
          parsed = scanned;
          scannedPages.push(number);
        } else if (parsed.length) nativeCount++;
      } else nativeCount++;
      if (!parsed.length) emptyPages.push(number);
      for (const row of parsed) rows.push(row);
      page.cleanup();
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    await Promise.all([scanner?.close(), destroying ?? task.destroy()]);
  }
  signal.throwIfAborted();
  const sources = devOcr ? `Pages used · Docker ${dockerCount} · Tesseract.js ${scannedPages.length - dockerCount} · PDF text ${nativeCount}` : undefined;
  return { rows, pageCount, emptyPages, scannedPages, notes, sources };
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
