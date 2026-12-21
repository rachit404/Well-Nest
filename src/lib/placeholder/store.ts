import 'server-only';
import type { SessionRecord, UserRecord } from '@/features/auth/types/auth.types';
import type {
  AccountRecord,
  GoalRecord,
  TransactionImportRecord,
  TransactionRecord,
} from '@/features/finance/types/finance.types';
import type { ClothingItemRecord, OutfitRecord } from '@/features/wardrobe/types/wardrobe.types';
import type { TaskRecord } from '@/features/tasks/types/task.types';
import type { PbAccountRecord, PbEntryRecord } from '@/features/pb/types/pb.types';
import { getServerEnv } from '@/lib/config/env';

/**
 * Temporary in-memory storage for legacy modules without MongoDB repositories.
 * Data resets when the development server restarts.
 */
export type PlaceholderStore = {
  users: UserRecord[];
  sessions: SessionRecord[];
  accounts: AccountRecord[];
  transactions: TransactionRecord[];
  transactionImports: TransactionImportRecord[];
  goals: GoalRecord[];
  tasks: TaskRecord[];
  clothingItems: ClothingItemRecord[];
  outfits: OutfitRecord[];
  pbAccounts: PbAccountRecord[];
  pbEntries: PbEntryRecord[];
};

export function isPlaceholderModeActive(): boolean {
  return getServerEnv().NODE_ENV !== 'production';
}

export function assertPlaceholderDataAvailable(): void {
  if (getServerEnv().NODE_ENV === 'production') {
    throw new Error('Finance, tasks and wardrobe repositories must use MongoDB before production deployment.');
  }
}

const globalWithStore = globalThis as typeof globalThis & { wellnestPlaceholderStore?: PlaceholderStore };

export function getPlaceholderStore(): PlaceholderStore {
  assertPlaceholderDataAvailable();
  if (!globalWithStore.wellnestPlaceholderStore) {
    globalWithStore.wellnestPlaceholderStore = {
      users: [],
      sessions: [],
      accounts: [],
      transactions: [],
      transactionImports: [],
      goals: [],
      tasks: [],
      clothingItems: [],
      outfits: [],
      pbAccounts: [],
      pbEntries: [],
    };
  }
  const store = globalWithStore.wellnestPlaceholderStore;
  store.pbAccounts ??= [];
  store.pbEntries ??= [];
  return globalWithStore.wellnestPlaceholderStore;
}
