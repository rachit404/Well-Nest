import 'server-only';
import { randomUUID } from 'node:crypto';
import mongoose, { Schema } from 'mongoose';
import { connectToDatabase } from '@/lib/database/mongodb';
import { getServerEnv } from '@/lib/config/env';
import { getPlaceholderStore } from '@/lib/placeholder/store';
import type { PbAccountRecord, PbEntryInput, PbEntryRecord } from '@/features/pb/types/pb.types';

export type PbScheduleDeletionResult = 'scheduled' | 'not-found' | 'changed';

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

function isMongoMode(): boolean {
  return getServerEnv().MONGODB_URI !== undefined;
}

function getModels() {
  // Cache-busted so a hot reload picks up schema changes (e.g. the purge TTL field).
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

/** Drops placeholder accounts whose 14-day deletion window has elapsed, plus their entries. */
function purgeExpiredPlaceholder(userId: string): void {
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

export const pbRepository = {
  async listActiveAccounts(userId: string): Promise<PbAccountRecord[]> {
    if (!isMongoMode()) {
      purgeExpiredPlaceholder(userId);
      return getPlaceholderStore().pbAccounts
        .filter((account) => account.userId === userId && !account.purgeAt)
        .sort((a, b) => a.accountName.localeCompare(b.accountName));
    }
    await connectToDatabase();
    const { accountModel } = getModels();
    const rows = await accountModel.find({ userId, purgeAt: { $exists: false } }).lean();
    return rows.map(recordToAccount);
  },

  async listDeletedAccounts(userId: string): Promise<PbAccountRecord[]> {
    const now = new Date();
    if (!isMongoMode()) {
      purgeExpiredPlaceholder(userId);
      return getPlaceholderStore().pbAccounts
        .filter((account) => account.userId === userId && account.purgeAt && account.purgeAt > now)
        .sort((a, b) => a.purgeAt!.getTime() - b.purgeAt!.getTime());
    }
    await connectToDatabase();
    const { accountModel } = getModels();
    const rows = await accountModel.find({ userId, purgeAt: { $gt: now } }).lean();
    return rows.map(recordToAccount);
  },

  async insertAccount(userId: string, data: Pick<PbAccountRecord, 'accountName' | 'bankName' | 'accountNumber'>): Promise<PbAccountRecord> {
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
  },

  async listEntries(
    userId: string,
    filter: { accountId?: string; startDate?: string; endDate?: string } = {},
  ): Promise<PbEntryRecord[]> {
    let entries: PbEntryRecord[];
    if (!isMongoMode()) {
      purgeExpiredPlaceholder(userId);
      entries = getPlaceholderStore().pbEntries.filter((entry) => entry.userId === userId && !entry.purgeAt);
    } else {
      await connectToDatabase();
      const { entryModel } = getModels();
      const rows = await entryModel.find({ userId, purgeAt: { $exists: false } }).lean();
      entries = rows.map(recordToEntry);
    }
    const { accountId, startDate, endDate } = filter;
    return entries
      .filter((entry) => (!accountId || entry.accountId === accountId) && (!startDate || entry.date >= startDate) && (!endDate || entry.date <= endDate))
      .sort((a, b) => b.date.localeCompare(a.date));
  },

  async insertEntry(userId: string, data: PbEntryInput, duplicateKey: string): Promise<PbEntryRecord> {
    if (!isMongoMode()) {
      const now = new Date();
      const entry: PbEntryRecord = { id: randomUUID(), userId, ...data, duplicateKey, isOverlap: false, createdAt: now, updatedAt: now };
      getPlaceholderStore().pbEntries.push(entry);
      return entry;
    }
    await connectToDatabase();
    const { entryModel } = getModels();
    const row = await entryModel.create({ userId, ...data, duplicateKey, isOverlap: false });
    return recordToEntry(row.toObject());
  },

  async insertEntries(userId: string, rows: { data: PbEntryInput; duplicateKey: string }[]): Promise<void> {
    if (rows.length === 0) return;
    if (!isMongoMode()) {
      const now = new Date();
      getPlaceholderStore().pbEntries.push(...rows.map(({ data, duplicateKey }) => ({
        id: randomUUID(),
        userId,
        ...data,
        duplicateKey,
        isOverlap: false,
        createdAt: now,
        updatedAt: now,
      })));
      return;
    }
    await connectToDatabase();
    const { entryModel } = getModels();
    await entryModel.insertMany(rows.map(({ data, duplicateKey }) => ({ userId, ...data, duplicateKey, isOverlap: false })));
  },

  async saveReviewed(userId: string, rows: { id: string; data: PbEntryInput; duplicateKey: string }[]) {
    if (!rows.length) return;
    const now = new Date();
    if (!isMongoMode()) {
      const entries = getPlaceholderStore().pbEntries;
      const existing = new Set(entries.map(entry => entry.id));
      for (const { id, data, duplicateKey } of rows) {
        if (!existing.has(id)) entries.push({ id, userId, ...data, duplicateKey, isOverlap: false, createdAt: now, updatedAt: now });
      }
      return;
    }
    await connectToDatabase();
    const { entryModel } = getModels();
    // Mongo's unique _id also protects concurrent retries on standalone installations.
    await entryModel.bulkWrite(rows.map(({ id, data, duplicateKey }) => ({
      updateOne: {
        filter: { _id: new mongoose.Types.ObjectId(id), userId, accountId: data.accountId },
        update: { $setOnInsert: { ...data, userId, duplicateKey, isOverlap: false, createdAt: now, updatedAt: now } },
        upsert: true, timestamps: false,
      },
    })), { ordered: false });
  },

  async updateEntry(userId: string, entryId: string, data: PbEntryInput, duplicateKey: string): Promise<PbEntryRecord | undefined> {
    if (!isMongoMode()) {
      const entry = getPlaceholderStore().pbEntries.find((candidate) => candidate.id === entryId && candidate.userId === userId);
      if (!entry) return undefined;
      Object.assign(entry, data, { duplicateKey, updatedAt: new Date() });
      return entry;
    }
    await connectToDatabase();
    const { entryModel } = getModels();
    const row = await entryModel.findOneAndUpdate({ _id: entryId, userId }, { $set: { ...data, duplicateKey } }, { new: true }).lean();
    return row ? recordToEntry(row as EntryDocument) : undefined;
  },

  async deleteEntry(userId: string, entryId: string): Promise<void> {
    if (!isMongoMode()) {
      const store = getPlaceholderStore();
      store.pbEntries = store.pbEntries.filter((entry) => !(entry.id === entryId && entry.userId === userId));
      return;
    }
    await connectToDatabase();
    const { entryModel } = getModels();
    await entryModel.deleteOne({ _id: entryId, userId });
  },

  /** Hard-deletes the given entries that belong to the user; returns how many rows were removed. */
  async deleteEntries(userId: string, entryIds: string[]): Promise<number> {
    if (entryIds.length === 0) return 0;
    if (!isMongoMode()) {
      const store = getPlaceholderStore();
      const ids = new Set(entryIds);
      const before = store.pbEntries.length;
      store.pbEntries = store.pbEntries.filter((entry) => entry.userId !== userId || !ids.has(entry.id));
      return before - store.pbEntries.length;
    }
    await connectToDatabase();
    const { entryModel } = getModels();
    // Placeholder ids are UUIDs, so drop anything Mongoose could not cast to an ObjectId.
    const objectIds = entryIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (objectIds.length === 0) return 0;
    const result = await entryModel.deleteMany({ userId, _id: { $in: objectIds } });
    return result.deletedCount ?? 0;
  },

  /** Hard-deletes every entry the user owns, across all accounts. */
  async deleteAllEntries(userId: string): Promise<number> {
    if (!isMongoMode()) {
      const store = getPlaceholderStore();
      const before = store.pbEntries.length;
      store.pbEntries = store.pbEntries.filter((entry) => entry.userId !== userId);
      return before - store.pbEntries.length;
    }
    await connectToDatabase();
    const { entryModel } = getModels();
    const result = await entryModel.deleteMany({ userId });
    return result.deletedCount ?? 0;
  },

  async setOverlapFlags(userId: string, flags: { id: string; isOverlap: boolean }[]): Promise<void> {
    if (!flags.length) return;
    if (!isMongoMode()) {
      const entries = getPlaceholderStore().pbEntries;
      flags.forEach(({ id, isOverlap }) => {
        const entry = entries.find((candidate) => candidate.id === id && candidate.userId === userId);
        if (entry) entry.isOverlap = isOverlap;
      });
      return;
    }
    await connectToDatabase();
    const { entryModel } = getModels();
    await entryModel.bulkWrite(flags.map(({ id, isOverlap }) => ({
      updateOne: { filter: { _id: new mongoose.Types.ObjectId(id), userId }, update: { $set: { isOverlap } } },
    })));
  },

  async scheduleAccountDeletion(userId: string, accountId: string): Promise<PbScheduleDeletionResult> {
    const purgeAt = new Date(Date.now() + accountDeletionGraceMs);
    if (!isMongoMode()) {
      const store = getPlaceholderStore();
      purgeExpiredPlaceholder(userId);
      const account = store.pbAccounts.find((candidate) =>
        candidate.id === accountId && candidate.userId === userId && !candidate.purgeAt,
      );
      if (!account) return 'not-found';
      account.purgeAt = purgeAt;
      store.pbEntries.forEach((entry) => {
        if (entry.userId === userId && entry.accountId === accountId) entry.purgeAt = purgeAt;
      });
      return 'scheduled';
    }

    await connectToDatabase();
    const { accountModel, entryModel } = getModels();
    await Promise.all([accountModel.createIndexes(), entryModel.createIndexes()]);
    const account = await accountModel.findOne({ _id: accountId, userId, purgeAt: { $exists: false } }).lean();
    if (!account) return 'not-found';

    try {
      await entryModel.updateMany({ userId, accountId, purgeAt: { $exists: false } }, { $set: { purgeAt } });
      const result = await accountModel.updateOne(
        { _id: accountId, userId, purgeAt: { $exists: false } },
        { $set: { purgeAt } },
      );
      if (result.matchedCount !== 1) return 'changed';
    } catch (error) {
      await entryModel.updateMany({ userId, accountId, purgeAt }, { $unset: { purgeAt: 1 } });
      throw error;
    }
    return 'scheduled';
  },

  async restoreAccount(userId: string, accountId: string): Promise<boolean> {
    const now = new Date();
    if (!isMongoMode()) {
      const store = getPlaceholderStore();
      purgeExpiredPlaceholder(userId);
      const account = store.pbAccounts.find((candidate) =>
        candidate.id === accountId && candidate.userId === userId && candidate.purgeAt && candidate.purgeAt > now,
      );
      if (!account) return false;
      delete account.purgeAt;
      store.pbEntries.forEach((entry) => {
        if (entry.userId === userId && entry.accountId === accountId) delete entry.purgeAt;
      });
      return true;
    }

    await connectToDatabase();
    const { accountModel, entryModel } = getModels();
    const account = await accountModel.findOne({ _id: accountId, userId, purgeAt: { $gt: now } }).lean();
    if (!account?.purgeAt) return false;

    const result = await accountModel.updateOne(
      { _id: accountId, userId, purgeAt: { $gt: now } },
      { $unset: { purgeAt: 1 } },
    );
    if (result.matchedCount !== 1) return false;
    try {
      await entryModel.updateMany({ userId, accountId, purgeAt: { $gt: now } }, { $unset: { purgeAt: 1 } });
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
    return true;
  },
};
