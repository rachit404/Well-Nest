import 'server-only';
import mongoose, { Schema } from 'mongoose';
import type {
  AccountRecord,
  GoalContribution,
  GoalRecord,
  TransactionImportRecord,
  TransactionRecord,
} from '@/features/finance/types/finance.types';
import { getServerEnv } from '@/lib/config/env';
import { connectToDatabase } from '@/lib/database/mongodb';
import { getPlaceholderStore } from '@/lib/placeholder/store';

function isMongoConfigured(): boolean {
  return getServerEnv().MONGODB_URI !== undefined;
}

type AccountDoc = AccountRecord & { _id: mongoose.Types.ObjectId };
type TransactionDoc = TransactionRecord & { _id: mongoose.Types.ObjectId };
type GoalDoc = GoalRecord & { _id: mongoose.Types.ObjectId };
type ImportDoc = TransactionImportRecord & { _id: mongoose.Types.ObjectId };

const accountSchema = new Schema<AccountDoc>(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    kind: { type: String, enum: ['bank', 'wallet', 'cash', 'other'], required: true },
    openingBalancePaise: { type: Number, required: true },
  },
  { timestamps: true },
);

const transactionSchema = new Schema<TransactionDoc>(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    type: { type: String, enum: ['income', 'expense', 'transfer'], required: true },
    amountPaise: { type: Number, required: true },
    occurredOn: { type: String, required: true, index: true },
    category: { type: String, required: true },
    accountId: { type: String, required: true, index: true },
    destinationAccountId: { type: String, default: null },
    paymentMethod: { type: String, enum: ['upi', 'card', 'bank-transfer', 'cash', 'other'], required: true },
    description: { type: String, default: '' },
    importBatchId: { type: String, default: null, index: true },
  },
  { timestamps: true },
);
transactionSchema.index({ userId: 1, occurredOn: -1 });

const contributionSchema = new Schema<GoalContribution>(
  {
    id: { type: String, required: true },
    amountPaise: { type: Number, required: true },
    note: { type: String, default: '' },
    addedAt: { type: Date, required: true },
  },
  { _id: false },
);

const goalSchema = new Schema<GoalDoc>(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    targetPaise: { type: Number, required: true },
    allocatedPaise: { type: Number, required: true },
    targetDate: { type: String, default: null },
    contributions: { type: [contributionSchema], default: [] },
  },
  { timestamps: true },
);

const importSchema = new Schema<ImportDoc>(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    fileName: { type: String, required: true },
    importedAt: { type: Date, required: true },
    rowsImported: { type: Number, required: true },
    rowsSkipped: { type: Number, required: true },
    duplicatesSkipped: { type: Number, required: true },
  },
  { versionKey: false },
);

async function getModels() {
  await connectToDatabase();
  return {
    Account: (mongoose.models.WellNestAccount as mongoose.Model<AccountDoc> | undefined)
      ?? mongoose.model<AccountDoc>('WellNestAccount', accountSchema),
    Transaction: (mongoose.models.WellNestTransaction as mongoose.Model<TransactionDoc> | undefined)
      ?? mongoose.model<TransactionDoc>('WellNestTransaction', transactionSchema),
    Goal: (mongoose.models.WellNestGoal as mongoose.Model<GoalDoc> | undefined)
      ?? mongoose.model<GoalDoc>('WellNestGoal', goalSchema),
    Import: (mongoose.models.WellNestTransactionImport as mongoose.Model<ImportDoc> | undefined)
      ?? mongoose.model<ImportDoc>('WellNestTransactionImport', importSchema),
  };
}

function toAccount(doc: AccountDoc): AccountRecord {
  return {
    id: doc.id,
    userId: doc.userId,
    name: doc.name,
    kind: doc.kind,
    openingBalancePaise: doc.openingBalancePaise,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function toTransaction(doc: TransactionDoc): TransactionRecord {
  return {
    id: doc.id,
    userId: doc.userId,
    type: doc.type,
    amountPaise: doc.amountPaise,
    occurredOn: doc.occurredOn,
    category: doc.category,
    accountId: doc.accountId,
    destinationAccountId: doc.destinationAccountId ?? null,
    paymentMethod: doc.paymentMethod,
    description: doc.description ?? '',
    importBatchId: doc.importBatchId ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function toGoal(doc: GoalDoc): GoalRecord {
  return {
    id: doc.id,
    userId: doc.userId,
    name: doc.name,
    targetPaise: doc.targetPaise,
    allocatedPaise: doc.allocatedPaise,
    targetDate: doc.targetDate ?? null,
    contributions: (doc.contributions ?? []).map((entry) => ({
      id: entry.id,
      amountPaise: entry.amountPaise,
      note: entry.note ?? '',
      addedAt: entry.addedAt,
    })),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function toImport(doc: ImportDoc): TransactionImportRecord {
  return {
    id: doc.id,
    userId: doc.userId,
    fileName: doc.fileName,
    importedAt: doc.importedAt,
    rowsImported: doc.rowsImported,
    rowsSkipped: doc.rowsSkipped,
    duplicatesSkipped: doc.duplicatesSkipped,
  };
}

export const financeRepository = {
  async listAccounts(userId: string): Promise<AccountRecord[]> {
    if (!isMongoConfigured()) return getPlaceholderStore().accounts.filter((a) => a.userId === userId);
    const { Account } = await getModels();
    const rows = await Account.find({ userId }).lean();
    return (rows as AccountDoc[]).map(toAccount);
  },

  async findAccount(userId: string, accountId: string): Promise<AccountRecord | undefined> {
    if (!isMongoConfigured()) {
      return getPlaceholderStore().accounts.find((a) => a.id === accountId && a.userId === userId);
    }
    const { Account } = await getModels();
    const row = await Account.findOne({ id: accountId, userId }).lean();
    return row ? toAccount(row as AccountDoc) : undefined;
  },

  async insertAccount(record: AccountRecord): Promise<void> {
    if (!isMongoConfigured()) {
      getPlaceholderStore().accounts.push(record);
      return;
    }
    const { Account } = await getModels();
    await Account.create(record);
  },

  async updateAccount(userId: string, accountId: string, patch: Partial<AccountRecord>): Promise<void> {
    if (!isMongoConfigured()) {
      const account = getPlaceholderStore().accounts.find((a) => a.id === accountId && a.userId === userId);
      if (account) Object.assign(account, patch);
      return;
    }
    const { Account } = await getModels();
    await Account.updateOne({ id: accountId, userId }, { $set: patch });
  },

  async deleteAccount(userId: string, accountId: string): Promise<void> {
    if (!isMongoConfigured()) {
      const store = getPlaceholderStore();
      store.accounts = store.accounts.filter((a) => !(a.id === accountId && a.userId === userId));
      return;
    }
    const { Account } = await getModels();
    await Account.deleteOne({ id: accountId, userId });
  },

  async listTransactions(userId: string): Promise<TransactionRecord[]> {
    if (!isMongoConfigured()) return getPlaceholderStore().transactions.filter((t) => t.userId === userId);
    const { Transaction } = await getModels();
    const rows = await Transaction.find({ userId }).lean();
    return (rows as TransactionDoc[]).map(toTransaction);
  },

  async findTransaction(userId: string, transactionId: string): Promise<TransactionRecord | undefined> {
    if (!isMongoConfigured()) {
      return getPlaceholderStore().transactions.find((t) => t.id === transactionId && t.userId === userId);
    }
    const { Transaction } = await getModels();
    const row = await Transaction.findOne({ id: transactionId, userId }).lean();
    return row ? toTransaction(row as TransactionDoc) : undefined;
  },

  async insertTransaction(record: TransactionRecord): Promise<void> {
    if (!isMongoConfigured()) {
      getPlaceholderStore().transactions.push(record);
      return;
    }
    const { Transaction } = await getModels();
    await Transaction.create(record);
  },

  async insertTransactions(records: TransactionRecord[]): Promise<void> {
    if (records.length === 0) return;
    if (!isMongoConfigured()) {
      getPlaceholderStore().transactions.push(...records);
      return;
    }
    const { Transaction } = await getModels();
    await Transaction.insertMany(records);
  },

  async updateTransaction(userId: string, transactionId: string, patch: Partial<TransactionRecord>): Promise<void> {
    if (!isMongoConfigured()) {
      const transaction = getPlaceholderStore().transactions.find((t) => t.id === transactionId && t.userId === userId);
      if (transaction) Object.assign(transaction, patch);
      return;
    }
    const { Transaction } = await getModels();
    await Transaction.updateOne({ id: transactionId, userId }, { $set: patch });
  },

  async deleteTransaction(userId: string, transactionId: string): Promise<void> {
    if (!isMongoConfigured()) {
      const store = getPlaceholderStore();
      store.transactions = store.transactions.filter((t) => !(t.id === transactionId && t.userId === userId));
      return;
    }
    const { Transaction } = await getModels();
    await Transaction.deleteOne({ id: transactionId, userId });
  },

  async deleteTransactionsByBatch(userId: string, importBatchId: string): Promise<void> {
    if (!isMongoConfigured()) {
      const store = getPlaceholderStore();
      store.transactions = store.transactions.filter(
        (t) => t.userId !== userId || t.importBatchId !== importBatchId,
      );
      return;
    }
    const { Transaction } = await getModels();
    await Transaction.deleteMany({ userId, importBatchId });
  },

  async hasTransactionsForAccount(userId: string, accountId: string): Promise<boolean> {
    if (!isMongoConfigured()) {
      return getPlaceholderStore().transactions.some(
        (t) => t.userId === userId && (t.accountId === accountId || t.destinationAccountId === accountId),
      );
    }
    const { Transaction } = await getModels();
    const exists = await Transaction.exists({
      userId,
      $or: [{ accountId }, { destinationAccountId: accountId }],
    });
    return exists !== null;
  },

  async listGoals(userId: string): Promise<GoalRecord[]> {
    if (!isMongoConfigured()) return getPlaceholderStore().goals.filter((g) => g.userId === userId);
    const { Goal } = await getModels();
    const rows = await Goal.find({ userId }).lean();
    return (rows as GoalDoc[]).map(toGoal);
  },

  async findGoal(userId: string, goalId: string): Promise<GoalRecord | undefined> {
    if (!isMongoConfigured()) {
      return getPlaceholderStore().goals.find((g) => g.id === goalId && g.userId === userId);
    }
    const { Goal } = await getModels();
    const row = await Goal.findOne({ id: goalId, userId }).lean();
    return row ? toGoal(row as GoalDoc) : undefined;
  },

  async insertGoal(record: GoalRecord): Promise<void> {
    if (!isMongoConfigured()) {
      getPlaceholderStore().goals.push(record);
      return;
    }
    const { Goal } = await getModels();
    await Goal.create(record);
  },

  async updateGoal(userId: string, goalId: string, patch: Partial<GoalRecord>): Promise<void> {
    if (!isMongoConfigured()) {
      const goal = getPlaceholderStore().goals.find((g) => g.id === goalId && g.userId === userId);
      if (goal) Object.assign(goal, patch);
      return;
    }
    const { Goal } = await getModels();
    await Goal.updateOne({ id: goalId, userId }, { $set: patch });
  },

  async deleteGoal(userId: string, goalId: string): Promise<void> {
    if (!isMongoConfigured()) {
      const store = getPlaceholderStore();
      store.goals = store.goals.filter((g) => !(g.id === goalId && g.userId === userId));
      return;
    }
    const { Goal } = await getModels();
    await Goal.deleteOne({ id: goalId, userId });
  },

  async listImports(userId: string): Promise<TransactionImportRecord[]> {
    if (!isMongoConfigured()) return getPlaceholderStore().transactionImports.filter((r) => r.userId === userId);
    const { Import } = await getModels();
    const rows = await Import.find({ userId }).lean();
    return (rows as ImportDoc[]).map(toImport);
  },

  async findImport(userId: string, importId: string): Promise<TransactionImportRecord | undefined> {
    if (!isMongoConfigured()) {
      return getPlaceholderStore().transactionImports.find((r) => r.id === importId && r.userId === userId);
    }
    const { Import } = await getModels();
    const row = await Import.findOne({ id: importId, userId }).lean();
    return row ? toImport(row as ImportDoc) : undefined;
  },

  async insertImport(record: TransactionImportRecord): Promise<void> {
    if (!isMongoConfigured()) {
      getPlaceholderStore().transactionImports.push(record);
      return;
    }
    const { Import } = await getModels();
    await Import.create(record);
  },

  async deleteImport(userId: string, importId: string): Promise<void> {
    if (!isMongoConfigured()) {
      const store = getPlaceholderStore();
      store.transactionImports = store.transactionImports.filter((r) => !(r.id === importId && r.userId === userId));
      return;
    }
    const { Import } = await getModels();
    await Import.deleteOne({ id: importId, userId });
  },
};
