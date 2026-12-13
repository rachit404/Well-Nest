import { requireUser } from '@/lib/auth/session';
import { getPlaceholderStore } from '@/lib/placeholder/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await requireUser();
  const store = getPlaceholderStore();
  const data = {
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    account: {
      username: user.username,
      timezone: user.timezone,
    },
    accounts: store.accounts
      .filter((record) => record.userId === user.id)
      .map(({ id, name, kind, openingBalancePaise, createdAt, updatedAt }) => ({
        id,
        name,
        kind,
        openingBalancePaise,
        createdAt,
        updatedAt,
      })),
    transactions: store.transactions
      .filter((record) => record.userId === user.id)
      .map(({ id, type, amountPaise, occurredOn, category, accountId, destinationAccountId, paymentMethod, description, importBatchId, createdAt, updatedAt }) => ({
        id,
        type,
        amountPaise,
        occurredOn,
        category,
        accountId,
        destinationAccountId,
        paymentMethod,
        description,
        importBatchId: importBatchId ?? null,
        createdAt,
        updatedAt,
      })),
    savingsGoals: store.goals
      .filter((record) => record.userId === user.id)
      .map(({ id, name, targetPaise, allocatedPaise, targetDate, createdAt, updatedAt }) => ({
        id,
        name,
        targetPaise,
        allocatedPaise,
        targetDate,
        createdAt,
        updatedAt,
      })),
    tasks: store.tasks
      .filter((record) => record.userId === user.id)
      .map(({ id, name, summary, description, notes, deadline, status, statusSource, statusBeforeDelay, completedAt, createdAt, updatedAt }) => ({
        id,
        name,
        summary,
        description,
        notes,
        deadline,
        status,
        statusSource,
        statusBeforeDelay,
        completedAt,
        createdAt,
        updatedAt,
      })),
    wardrobeItems: store.clothingItems
      .filter((record) => record.userId === user.id)
      .map(({ id, name, category, colour, brand, size, occasion, season, photoKey, createdAt, updatedAt }) => ({
        id,
        name,
        category,
        colour,
        brand,
        size,
        occasion,
        season,
        hasPhoto: photoKey !== null,
        createdAt,
        updatedAt,
      })),
    outfits: store.outfits
      .filter((record) => record.userId === user.id)
      .map(({ id, name, itemIds, occasion, favourite, createdAt, updatedAt }) => ({
        id,
        name,
        itemIds,
        occasion,
        favourite,
        createdAt,
        updatedAt,
      })),
    transactionImports: store.transactionImports
      .filter((record) => record.userId === user.id)
      .map(({ id, fileName, importedAt, rowsImported, rowsSkipped, duplicatesSkipped }) => ({
        id,
        fileName,
        importedAt,
        rowsImported,
        rowsSkipped,
        duplicatesSkipped,
      })),
  };

  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="wellnest-export-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
