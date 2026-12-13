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
import { getServerEnv } from '@/lib/config/env';
import { DomainError } from '@/lib/errors/domain-error';

/**
 * In-memory stand-in for MongoDB while the database is not connected.
 * Every read and write goes through this module so the MongoDB repositories
 * can replace it without touching services or UI. Data resets when the
 * development server restarts.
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
};

export function isPlaceholderModeActive(): boolean {
  const { MONGODB_URI, NODE_ENV } = getServerEnv();
  return MONGODB_URI === undefined && NODE_ENV !== 'production';
}

export function assertPlaceholderDataAvailable(): void {
  const { MONGODB_URI, NODE_ENV } = getServerEnv();
  if (MONGODB_URI !== undefined) {
    throw new DomainError(
      'MONGODB_URI is set, but the MongoDB repositories are not built yet. Remove MONGODB_URI to keep using placeholder data.',
    );
  }
  if (NODE_ENV === 'production') {
    throw new DomainError('Placeholder data is for development only. Connect MongoDB before running in production.');
  }
}

const globalWithStore = globalThis as typeof globalThis & { wellnestPlaceholderStore?: PlaceholderStore };

export function getPlaceholderStore(): PlaceholderStore {
  assertPlaceholderDataAvailable();
  globalWithStore.wellnestPlaceholderStore ??= {
    users: [],
    sessions: [],
    accounts: [],
    transactions: [],
    transactionImports: [],
    goals: [],
    tasks: [],
    clothingItems: [],
    outfits: [],
  };
  return globalWithStore.wellnestPlaceholderStore;
}
