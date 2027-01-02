import 'server-only';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { postingKey } from '../lib/pb-checks';
import { getServerEnv } from '@/lib/config/env';
import { DomainError } from '@/lib/errors/domain-error';
import { pbAccountInputSchema, pbEntryIdsSchema, pbEntryInputSchema } from '@/features/pb/schemas/pb.schema';
import type { PbAccountRecord, PbEntryInput, PbEntryRecord, PbPdfPageDiagnostic } from '@/features/pb/types/pb.types';
import { pbRepository } from '@/features/pb/repositories/pb.repository';
import {
  countPdfDateOccurrences,
  getPdfOcrColumnLayout,
  hasOcrTransactions,
  hasTransactionTable,
  reconcileDirections,
  parsePdfOcrPage,
  parsePdfPageItems,
} from '@/features/pb/lib/pb-parser';
import { recognizePdfWithLocalOcr } from '@/features/pb/services/local-ocr.service';

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new DomainError(result.error.issues[0]?.message ?? 'Check the form and try again.');
  return result.data;
}

const nodeRequire = createRequire(resolve(process.cwd(), 'package.json'));

export function makeDuplicateKey(entry: Pick<PbEntryRecord, 'accountId' | 'date' | 'chequeNo' | 'particulars' | 'amount' | 'balance'>): string {
  return JSON.stringify([
    entry.accountId,
    entry.date,
    entry.chequeNo.trim(),
    entry.particulars.trim().toLocaleLowerCase(),
    entry.amount,
    entry.balance,
  ]);
}

export async function listPbAccounts(userId: string): Promise<PbAccountRecord[]> {
  return pbRepository.listActiveAccounts(userId);
}

export async function listDeletedPbAccounts(userId: string): Promise<PbAccountRecord[]> {
  return pbRepository.listDeletedAccounts(userId);
}

export async function createPbAccount(userId: string, input: unknown): Promise<PbAccountRecord> {
  const data = validate(pbAccountInputSchema, input);
  return pbRepository.insertAccount(userId, data);
}

export async function listPbEntries(userId: string, accountId?: string, startDate?: string, endDate?: string): Promise<PbEntryRecord[]> {
  return pbRepository.listEntries(userId, { accountId, startDate, endDate });
}

export async function schedulePbAccountDeletion(userId: string, accountId: string): Promise<void> {
  const result = await pbRepository.scheduleAccountDeletion(userId, accountId);
  if (result === 'not-found') throw new DomainError('That bank account was not found or is already scheduled for deletion.');
  if (result === 'changed') throw new DomainError('That bank account changed before deletion could be scheduled.');
  await refreshPbOverlaps(userId);
}

export async function restorePbAccount(userId: string, accountId: string): Promise<void> {
  const restored = await pbRepository.restoreAccount(userId, accountId);
  if (!restored) throw new DomainError('The restore window has expired for this bank account.');
  await refreshPbOverlaps(userId);
}

export async function createPbEntry(userId: string, input: unknown): Promise<PbEntryRecord> {
  const data = validate(pbEntryInputSchema, input) as PbEntryInput;
  const duplicateKey = makeDuplicateKey(data);
  const entry = await pbRepository.insertEntry(userId, data, duplicateKey);
  await refreshPbOverlaps(userId);
  return entry;
}

export async function updatePbEntry(userId: string, entryId: string, input: unknown): Promise<PbEntryRecord> {
  const data = validate(pbEntryInputSchema, input) as PbEntryInput;
  const duplicateKey = makeDuplicateKey(data);
  const entry = await pbRepository.updateEntry(userId, entryId, data, duplicateKey);
  if (!entry) throw new DomainError('That PB entry was not found.');
  await refreshPbOverlaps(userId);
  return entry;
}

export async function deletePbEntry(userId: string, entryId: string): Promise<void> {
  await pbRepository.deleteEntry(userId, entryId);
  await refreshPbOverlaps(userId);
}

/** Deletes every entry the caller selected (the rows currently matching the table filters). */
export async function deletePbEntries(userId: string, input: unknown): Promise<number> {
  const entryIds = validate(pbEntryIdsSchema, input);
  const deleted = await pbRepository.deleteEntries(userId, entryIds);
  if (deleted === 0) throw new DomainError('Those statement entries were already removed.');
  await refreshPbOverlaps(userId);
  return deleted;
}

/** Clears the whole PassBook for the caller, across every bank account. */
export async function deleteAllPbEntries(userId: string): Promise<number> {
  const deleted = await pbRepository.deleteAllEntries(userId);
  if (deleted === 0) throw new DomainError('There are no statement entries to delete.');
  await refreshPbOverlaps(userId);
  return deleted;
}

export async function refreshPbOverlaps(userId: string): Promise<void> {
  const entries = await pbRepository.listEntries(userId);
  const counts = new Map<string, number>();
  const keys = entries.map(entry => {
    const key = entry.accountId + ':' + (postingKey(entry) ?? entry.id);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return key;
  });
  await pbRepository.setOverlapFlags(
    userId,
    entries.flatMap((entry, index) => {
      const isOverlap = counts.get(keys[index]!)! > 1;
      return entry.isOverlap === isOverlap ? [] : [{ id: entry.id, isOverlap }];
    }),
  );
}

export async function importPbPdf(userId: string, accountId: string, fileName: string, bytes: ArrayBuffer): Promise<{ imported: number; skipped: number; overlaps: number; needsOcr: boolean; ocrUsed: boolean; partialPages: number[]; pageDiagnostics: PbPdfPageDiagnostic[] }> {
  const accounts = await listPbAccounts(userId);
  const account = accounts.find((candidate) => candidate.id === accountId);
  if (!account) throw new DomainError('Choose a valid bank account.');

  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(
    nodeRequire.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs'),
  ).href;
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)), useWorkerFetch: false });
  const document = await loadingTask.promise;
  const nativeRowsByPage = new Map<number, ReturnType<typeof parsePdfPageItems>>();
  const nativeContext = {};
  const dateOccurrencesByPage = new Map<number, number>();
  let shouldRunOcr = false;
  const pageCount = document.numPages;
  try {
    if (pageCount > 250) throw new DomainError('The statement must contain 250 pages or fewer.');
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const textItems = content.items.flatMap((item) => {
        if (!('str' in item) || !item.str.trim()) return [];
        return [{ str: item.str, transform: item.transform, width: item.width }];
      });
      const pageText = textItems.map((item) => item.str).join(' ');
      if (textItems.length && !hasTransactionTable(textItems)) continue;
      const rows = parsePdfPageItems(textItems, fileName, pageNumber, account.bankName, nativeContext);
      nativeRowsByPage.set(pageNumber, rows);
      const dateOccurrences = countPdfDateOccurrences(pageText);
      dateOccurrencesByPage.set(pageNumber, dateOccurrences);
      if (rows.length === 0 || dateOccurrences > rows.length) shouldRunOcr = true;
    }
  } finally {
    await loadingTask.destroy();
  }

  const nativeRowCount = [...nativeRowsByPage.values()].reduce((total, rows) => total + rows.length, 0);
  let ocrUsed = false;
  let ocrPageCount = 0;
  let ocrRowCount = 0;
  const ocrRowsByPage = new Map<number, number>();
  const ocrHeaderColumnsByPage = new Map<number, number>();
  const ocrLayoutColumnsByPage = new Map<number, number>();
  if (shouldRunOcr) {
    const ocrResult = await recognizePdfWithLocalOcr(fileName, bytes, undefined, undefined, [...nativeRowsByPage.keys()]);
    ocrPageCount = ocrResult.pages.length;
    let inheritedColumnLayout: ReturnType<typeof getPdfOcrColumnLayout>;
    const ocrContext = {};
    const ocrPages = [...ocrResult.pages].sort((a, b) => a.page_number - b.page_number);
    for (const page of ocrPages) {
      if (!nativeRowsByPage.has(page.page_number) ||
          !hasOcrTransactions(page.blocks, page.text, ocrResult.renderDpi)) continue;
      const pageColumnLayout = getPdfOcrColumnLayout(page.blocks, ocrResult.renderDpi);
      if (pageColumnLayout && (!inheritedColumnLayout || pageColumnLayout.size > inheritedColumnLayout.size)) {
        inheritedColumnLayout = pageColumnLayout;
      }
      ocrHeaderColumnsByPage.set(page.page_number, pageColumnLayout?.size ?? 0);
      ocrLayoutColumnsByPage.set(page.page_number, inheritedColumnLayout?.size ?? 0);
      const ocrText = page.text || page.blocks.map((block) => block.text).join(' ');
      dateOccurrencesByPage.set(
        page.page_number,
        Math.max(
          dateOccurrencesByPage.get(page.page_number) ?? 0,
          countPdfDateOccurrences(ocrText),
        ),
      );
      const ocrRows = parsePdfOcrPage(
        page.blocks,
        page.text,
        fileName,
        page.page_number,
        account.bankName,
        ocrResult.renderDpi,
        inheritedColumnLayout,
        ocrContext,
      );
      ocrRowCount += ocrRows.length;
      ocrRowsByPage.set(page.page_number, ocrRows.length);
      const nativeRows = nativeRowsByPage.get(page.page_number) ?? [];
      if (ocrRows.length > nativeRows.length) nativeRowsByPage.set(page.page_number, ocrRows);
    }
    ocrUsed = true;
  }

  const parsedRows = [...nativeRowsByPage.values()].flat();
  reconcileDirections(parsedRows);
  const partialPages = [...nativeRowsByPage.entries()]
    .filter(([pageNumber, rows]) => (dateOccurrencesByPage.get(pageNumber) ?? 0) > rows.length)
    .map(([pageNumber]) => pageNumber);
  const pageDiagnostics = [...nativeRowsByPage.entries()].map(([pageNumber, rows]) => ({
    pageNumber,
    dateCandidates: dateOccurrencesByPage.get(pageNumber) ?? 0,
    mappedRows: rows.length,
    ocrRows: ocrRowsByPage.get(pageNumber) ?? 0,
    headerColumns: ocrHeaderColumnsByPage.get(pageNumber) ?? 0,
    layoutColumns: ocrLayoutColumnsByPage.get(pageNumber) ?? 0,
  }));

  const existing = await listPbEntries(userId, accountId);
  const seen = new Set(existing.map(entry => makeDuplicateKey(entry)));
  const inserts: { data: PbEntryInput; duplicateKey: string }[] = [];
  for (const row of parsedRows) {
    if (row.ambiguousAmount || !row.amount || row.missingBalance) continue;
    const data: PbEntryInput = {
      accountId,
      date: row.date,
      chequeNo: row.chequeNo,
      bankName: row.bankName || account.bankName,
      particulars: row.particulars,
      withdrawals: row.withdrawals,
      deposits: row.deposits,
      drCr: row.drCr,
      balance: row.balance,
      amount: row.amount,
      tds: row.tds,
      netAmount: row.netAmount,
      sourceFileName: fileName,
      sourcePage: row.sourcePage,
    };
    const key = makeDuplicateKey(data);
    if (seen.has(key)) continue;
    seen.add(key);
    inserts.push({ data, duplicateKey: key });
  }

  await pbRepository.insertEntries(userId, inserts);
  await refreshPbOverlaps(userId);
  const allEntries = await listPbEntries(userId, accountId);
  if (getServerEnv().NODE_ENV === 'development') {
    console.info('[WellNest] PB PDF import summary', {
      pages: pageCount,
      nativeRows: nativeRowCount,
      ocrUsed,
      ocrPages: ocrPageCount,
      ocrRows: ocrRowCount,
      mappedRows: parsedRows.length,
      imported: inserts.length,
      skipped: parsedRows.length - inserts.length,
      partialPages,
      pageCounts: pageDiagnostics,
    });
  }
  return {
    imported: inserts.length,
    skipped: parsedRows.length - inserts.length,
    overlaps: allEntries.filter((entry) => entry.isOverlap).length,
    needsOcr: false,
    ocrUsed,
    partialPages,
    pageDiagnostics,
  };
}
