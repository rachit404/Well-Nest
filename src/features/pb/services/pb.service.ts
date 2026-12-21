import 'server-only';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import mongoose, { Schema } from 'mongoose';
import { z } from 'zod';
import { connectToDatabase } from '@/lib/database/mongodb';
import { getServerEnv } from '@/lib/config/env';
import { getPlaceholderStore } from '@/lib/placeholder/store';
import { DomainError } from '@/lib/errors/domain-error';
import { pbAccountInputSchema, pbEntryInputSchema } from '@/features/pb/schemas/pb.schema';
import type { PbAccountRecord, PbEntryInput, PbEntryRecord, PbPdfPageDiagnostic } from '@/features/pb/types/pb.types';
import {
  countPdfDateOccurrences,
  getPdfOcrColumnLayout,
  parsePdfOcrPage,
  parsePdfPageItems,
} from '@/features/pb/lib/pb-parser';
import { recognizePdfWithLocalOcr } from '@/features/pb/services/local-ocr.service';

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new DomainError(result.error.issues[0]?.message ?? 'Check the form and try again.');
  return result.data;
}

type AccountDocument = PbAccountRecord & { _id: mongoose.Types.ObjectId };
type EntryDocument = PbEntryRecord & { _id: mongoose.Types.ObjectId };
const accountDeletionGraceMs = 14 * 24 * 60 * 60 * 1000;

const accountSchema = new Schema<AccountDocument>(
  {
    userId: { type: String, required: true, index: true },
    accountName: { type: String, required: true },
    bankName: { type: String, required: true },
    accountNumber: { type: String, default: '' },
    purgeAt: { type: Date },
  },
  { timestamps: true },
);
accountSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0, sparse: true, name: 'pb_account_purge_ttl' });

const entrySchema = new Schema<EntryDocument>(
  {
    userId: { type: String, required: true, index: true },
    accountId: { type: String, required: true, index: true },
    date: { type: String, required: true, index: true },
    chequeNo: { type: String, default: '' },
    bankName: { type: String, default: '' },
    particulars: { type: String, default: '' },
    withdrawals: { type: Number, default: 0 },
    deposits: { type: Number, default: 0 },
    drCr: { type: String, enum: ['DR', 'CR'], required: true },
    balance: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    tds: { type: Number, default: 0 },
    netAmount: { type: Number, default: 0 },
    sourceFileName: { type: String, default: null },
    sourcePage: { type: Number, default: null },
    duplicateKey: { type: String, required: true, index: true },
    isOverlap: { type: Boolean, default: false },
    purgeAt: { type: Date },
  },
  { timestamps: true },
);
entrySchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0, sparse: true, name: 'pb_entry_purge_ttl' });

const nodeRequire = createRequire(resolve(process.cwd(), 'package.json'));

function getModels() {
  const cachedAccountModel = mongoose.models.PbAccount as mongoose.Model<AccountDocument> | undefined;
  const cachedEntryModel = mongoose.models.PbEntry as mongoose.Model<EntryDocument> | undefined;
  if (cachedAccountModel && !cachedAccountModel.schema.path('purgeAt')) mongoose.deleteModel('PbAccount');
  if (cachedEntryModel && !cachedEntryModel.schema.path('purgeAt')) mongoose.deleteModel('PbEntry');
  const accountModel =
    (mongoose.models.PbAccount as mongoose.Model<AccountDocument> | undefined) ??
    mongoose.model<AccountDocument>('PbAccount', accountSchema);
  const entryModel =
    (mongoose.models.PbEntry as mongoose.Model<EntryDocument> | undefined) ??
    mongoose.model<EntryDocument>('PbEntry', entrySchema);
  return { accountModel, entryModel };
}

function isMongoMode(): boolean {
  return getServerEnv().MONGODB_URI !== undefined;
}

function recordToAccount(record: AccountDocument): PbAccountRecord {
  return { id: String(record._id), userId: record.userId, accountName: record.accountName, bankName: record.bankName, accountNumber: record.accountNumber, purgeAt: record.purgeAt ?? null, createdAt: record.createdAt, updatedAt: record.updatedAt };
}

function recordToEntry(record: EntryDocument): PbEntryRecord {
  return {
    id: String(record._id),
    userId: record.userId,
    accountId: record.accountId,
    date: record.date,
    chequeNo: record.chequeNo,
    bankName: record.bankName,
    particulars: record.particulars,
    withdrawals: record.withdrawals,
    deposits: record.deposits,
    drCr: record.drCr,
    balance: record.balance,
    amount: record.amount,
    tds: record.tds,
    netAmount: record.netAmount,
    sourceFileName: record.sourceFileName,
    sourcePage: record.sourcePage,
    duplicateKey: record.duplicateKey,
    isOverlap: record.isOverlap,
    purgeAt: record.purgeAt ?? null,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function purgeExpiredPlaceholderPbAccounts(userId: string): void {
  const store = getPlaceholderStore();
  const now = Date.now();
  const expiredAccountIds = new Set(
    store.pbAccounts
      .filter((account) => account.userId === userId && account.purgeAt && account.purgeAt.getTime() <= now)
      .map((account) => account.id),
  );
  if (expiredAccountIds.size === 0) return;
  store.pbEntries = store.pbEntries.filter(
    (entry) => entry.userId !== userId || !expiredAccountIds.has(entry.accountId),
  );
  store.pbAccounts = store.pbAccounts.filter(
    (account) => account.userId !== userId || !expiredAccountIds.has(account.id),
  );
}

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
  if (!isMongoMode()) {
    purgeExpiredPlaceholderPbAccounts(userId);
    return getPlaceholderStore().pbAccounts
      .filter((account) => account.userId === userId && !account.purgeAt)
      .sort((a, b) => a.accountName.localeCompare(b.accountName));
  }
  await connectToDatabase();
  const { accountModel } = getModels();
  const rows = await accountModel.find({ userId, purgeAt: { $exists: false } }).lean();
  return rows.map(recordToAccount);
}

export async function listDeletedPbAccounts(userId: string): Promise<PbAccountRecord[]> {
  const now = new Date();
  if (!isMongoMode()) {
    purgeExpiredPlaceholderPbAccounts(userId);
    return getPlaceholderStore().pbAccounts
      .filter((account) => account.userId === userId && account.purgeAt && account.purgeAt > now)
      .sort((a, b) => a.purgeAt!.getTime() - b.purgeAt!.getTime());
  }
  await connectToDatabase();
  const { accountModel } = getModels();
  const rows = await accountModel.find({ userId, purgeAt: { $gt: now } }).lean();
  return rows.map(recordToAccount);
}

export async function createPbAccount(userId: string, input: unknown): Promise<PbAccountRecord> {
  const data = validate(pbAccountInputSchema, input);
  if (!isMongoMode()) {
    const now = new Date();
    const account: PbAccountRecord = { id: randomUUID(), userId, ...data, createdAt: now, updatedAt: now };
    getPlaceholderStore().pbAccounts.push(account);
    return account;
  }
  await connectToDatabase();
  const { accountModel } = getModels();
  const row = await accountModel.create({ userId, ...data });
  return recordToAccount(row.toObject());
}

export async function listPbEntries(userId: string, accountId?: string, startDate?: string, endDate?: string): Promise<PbEntryRecord[]> {
  let entries: PbEntryRecord[];
  if (!isMongoMode()) {
    purgeExpiredPlaceholderPbAccounts(userId);
    entries = getPlaceholderStore().pbEntries.filter((entry) => entry.userId === userId && !entry.purgeAt);
  } else {
    await connectToDatabase();
    const { entryModel } = getModels();
    const rows = await entryModel.find({ userId, purgeAt: { $exists: false } }).lean();
    entries = rows.map(recordToEntry);
  }
  return entries
    .filter((entry) => (!accountId || entry.accountId === accountId) && (!startDate || entry.date >= startDate) && (!endDate || entry.date <= endDate))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function schedulePbAccountDeletion(userId: string, accountId: string): Promise<void> {
  const purgeAt = new Date(Date.now() + accountDeletionGraceMs);
  if (!isMongoMode()) {
    const store = getPlaceholderStore();
    purgeExpiredPlaceholderPbAccounts(userId);
    const account = store.pbAccounts.find((candidate) =>
      candidate.id === accountId && candidate.userId === userId && !candidate.purgeAt,
    );
    if (!account) throw new DomainError('That bank account was not found or is already scheduled for deletion.');
    account.purgeAt = purgeAt;
    store.pbEntries.forEach((entry) => {
      if (entry.userId === userId && entry.accountId === accountId) entry.purgeAt = purgeAt;
    });
    await refreshPbOverlaps(userId);
    return;
  }

  await connectToDatabase();
  const { accountModel, entryModel } = getModels();
  await Promise.all([accountModel.createIndexes(), entryModel.createIndexes()]);
  const account = await accountModel.findOne({
    _id: accountId,
    userId,
    purgeAt: { $exists: false },
  }).lean();
  if (!account) throw new DomainError('That bank account was not found or is already scheduled for deletion.');

  try {
    await entryModel.updateMany({ userId, accountId, purgeAt: { $exists: false } }, { $set: { purgeAt } });
    const result = await accountModel.updateOne(
      { _id: accountId, userId, purgeAt: { $exists: false } },
      { $set: { purgeAt } },
    );
    if (result.matchedCount !== 1) throw new DomainError('That bank account changed before deletion could be scheduled.');
  } catch (error) {
    await entryModel.updateMany({ userId, accountId, purgeAt }, { $unset: { purgeAt: 1 } });
    throw error;
  }
  await refreshPbOverlaps(userId);
}

export async function restorePbAccount(userId: string, accountId: string): Promise<void> {
  const now = new Date();
  if (!isMongoMode()) {
    const store = getPlaceholderStore();
    purgeExpiredPlaceholderPbAccounts(userId);
    const account = store.pbAccounts.find((candidate) =>
      candidate.id === accountId && candidate.userId === userId && candidate.purgeAt && candidate.purgeAt > now,
    );
    if (!account) throw new DomainError('The restore window has expired for this bank account.');
    delete account.purgeAt;
    store.pbEntries.forEach((entry) => {
      if (entry.userId === userId && entry.accountId === accountId) delete entry.purgeAt;
    });
    await refreshPbOverlaps(userId);
    return;
  }

  await connectToDatabase();
  const { accountModel, entryModel } = getModels();
  const account = await accountModel.findOne({ _id: accountId, userId, purgeAt: { $gt: now } }).lean();
  if (!account?.purgeAt) throw new DomainError('The restore window has expired for this bank account.');

  const result = await accountModel.updateOne(
    { _id: accountId, userId, purgeAt: { $gt: now } },
    { $unset: { purgeAt: 1 } },
  );
  if (result.matchedCount !== 1) throw new DomainError('The restore window has expired for this bank account.');
  try {
    await entryModel.updateMany(
      { userId, accountId, purgeAt: { $gt: now } },
      { $unset: { purgeAt: 1 } },
    );
  } catch (error) {
    await entryModel.updateMany(
      { userId, accountId, purgeAt: { $exists: false } },
      { $set: { purgeAt: account.purgeAt } },
    );
    await accountModel.updateOne(
      { _id: accountId, userId, purgeAt: { $exists: false } },
      { $set: { purgeAt: account.purgeAt } },
    );
    throw error;
  }
  await refreshPbOverlaps(userId);
}

export async function createPbEntry(userId: string, input: unknown): Promise<PbEntryRecord> {
  const data = validate(pbEntryInputSchema, input) as PbEntryInput;
  const duplicateKey = makeDuplicateKey({ accountId: data.accountId, date: data.date, chequeNo: data.chequeNo, particulars: data.particulars, amount: data.amount, balance: data.balance });
  if (!isMongoMode()) {
    const now = new Date();
    const entry: PbEntryRecord = { id: randomUUID(), userId, ...data, duplicateKey, isOverlap: false, createdAt: now, updatedAt: now };
    getPlaceholderStore().pbEntries.push(entry);
    await refreshPbOverlaps(userId);
    return entry;
  }
  await connectToDatabase();
  const { entryModel } = getModels();
  const row = await entryModel.create({ userId, ...data, duplicateKey, isOverlap: false });
  await refreshPbOverlaps(userId);
  return recordToEntry(row.toObject());
}

export async function updatePbEntry(userId: string, entryId: string, input: unknown): Promise<PbEntryRecord> {
  const data = validate(pbEntryInputSchema, input) as PbEntryInput;
  const duplicateKey = makeDuplicateKey({ accountId: data.accountId, date: data.date, chequeNo: data.chequeNo, particulars: data.particulars, amount: data.amount, balance: data.balance });
  if (!isMongoMode()) {
    const entry = getPlaceholderStore().pbEntries.find((candidate) => candidate.id === entryId && candidate.userId === userId);
    if (!entry) throw new DomainError('That PB entry was not found.');
    Object.assign(entry, data, { duplicateKey, updatedAt: new Date() });
    await refreshPbOverlaps(userId);
    return entry;
  }
  await connectToDatabase();
  const { entryModel } = getModels();
  const row = await entryModel.findOneAndUpdate({ _id: entryId, userId }, { $set: { ...data, duplicateKey } }, { new: true }).lean();
  if (!row) throw new DomainError('That PB entry was not found.');
  await refreshPbOverlaps(userId);
  return recordToEntry(row as EntryDocument);
}

export async function deletePbEntry(userId: string, entryId: string): Promise<void> {
  if (!isMongoMode()) {
    const store = getPlaceholderStore();
    store.pbEntries = store.pbEntries.filter((entry) => !(entry.id === entryId && entry.userId === userId));
    await refreshPbOverlaps(userId);
    return;
  }
  await connectToDatabase();
  const { entryModel } = getModels();
  await entryModel.deleteOne({ _id: entryId, userId });
  await refreshPbOverlaps(userId);
}

export async function refreshPbOverlaps(userId: string): Promise<void> {
  const entries = await listPbEntries(userId);
  const counts = new Map<string, number>();
  entries.forEach((entry) => counts.set(entry.duplicateKey, (counts.get(entry.duplicateKey) ?? 0) + 1));

  if (!isMongoMode()) {
    entries.forEach((entry) => {
      entry.isOverlap = (counts.get(entry.duplicateKey) ?? 0) > 1;
    });
    return;
  }
  await connectToDatabase();
  const { entryModel } = getModels();
  await Promise.all(entries.map((entry) => entryModel.updateOne({ _id: entry.id, userId }, { $set: { isOverlap: (counts.get(entry.duplicateKey) ?? 0) > 1 } })));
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
      const rows = parsePdfPageItems(textItems, fileName, pageNumber, account.bankName);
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
    const ocrResult = await recognizePdfWithLocalOcr(fileName, bytes);
    ocrPageCount = ocrResult.pages.length;
    let inheritedColumnLayout: ReturnType<typeof getPdfOcrColumnLayout>;
    const ocrPages = [...ocrResult.pages].sort((a, b) => a.page_number - b.page_number);
    for (const page of ocrPages) {
      if (page.page_number > pageCount) continue;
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
      );
      ocrRowCount += ocrRows.length;
      ocrRowsByPage.set(page.page_number, ocrRows.length);
      const nativeRows = nativeRowsByPage.get(page.page_number) ?? [];
      if (ocrRows.length > nativeRows.length) nativeRowsByPage.set(page.page_number, ocrRows);
    }
    ocrUsed = true;
  }

  const parsedRows = [...nativeRowsByPage.values()].flat();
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
  const seen = new Set(existing.map((entry) => entry.duplicateKey));
  const inserts: PbEntryInput[] = [];
  for (const row of parsedRows) {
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
    inserts.push(data);
  }

  if (!isMongoMode()) {
    const store = getPlaceholderStore();
    const now = new Date();
    store.pbEntries.push(...inserts.map((data) => ({
      id: randomUUID(),
      userId,
      ...data,
      duplicateKey: makeDuplicateKey({ accountId: data.accountId, date: data.date, chequeNo: data.chequeNo, particulars: data.particulars, amount: data.amount, balance: data.balance }),
      isOverlap: false,
      createdAt: now,
      updatedAt: now,
    })));
  } else if (inserts.length > 0) {
    await connectToDatabase();
    const { entryModel } = getModels();
    await entryModel.insertMany(inserts.map((data) => ({
      userId,
      ...data,
      duplicateKey: makeDuplicateKey({ accountId: data.accountId, date: data.date, chequeNo: data.chequeNo, particulars: data.particulars, amount: data.amount, balance: data.balance }),
      isOverlap: false,
    })));
  }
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
