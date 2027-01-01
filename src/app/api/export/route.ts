import { apiRoute } from '@/lib/api/route';
import {
  listAccounts,
  listAllTransactions,
  listGoals,
  listTransactionImports,
} from '@/features/finance/services/finance.service';
import { listPbAccounts, listPbEntries } from '@/features/pb/services/pb.service';
import { listAllTasks } from '@/features/tasks/services/task.service';
import { EMPTY_ITEM_FILTER } from '@/features/wardrobe/lib/filters';
import { listItems, listOutfits } from '@/features/wardrobe/services/wardrobe.service';
import { requireUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const GET = apiRoute('/api/export', 'GET', async () => {
  const user = await requireUser();
  const [accounts, transactions, savingsGoals, tasks, wardrobeItems, outfits, transactionImports, pbAccounts, pbEntries] =
    await Promise.all([
      listAccounts(user.id),
      listAllTransactions(user.id),
      listGoals(user.id),
      listAllTasks(user.id),
      listItems(user.id, EMPTY_ITEM_FILTER),
      listOutfits(user.id),
      listTransactionImports(user.id),
      listPbAccounts(user.id),
      listPbEntries(user.id),
    ]);

  const data = {
    formatVersion: 2,
    exportedAt: new Date().toISOString(),
    account: {
      username: user.username,
      timezone: user.timezone,
    },
    accounts: accounts.map(({ id, name, kind, openingBalancePaise, createdAt, updatedAt }) => ({
      id,
      name,
      kind,
      openingBalancePaise,
      createdAt,
      updatedAt,
    })),
    transactions: transactions.map(
      ({
        id,
        type,
        amountPaise,
        occurredOn,
        category,
        accountId,
        destinationAccountId,
        paymentMethod,
        description,
        importBatchId,
        createdAt,
        updatedAt,
      }) => ({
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
      }),
    ),
    savingsGoals: savingsGoals.map(({ id, name, targetPaise, allocatedPaise, targetDate, contributions, createdAt, updatedAt }) => ({
      id,
      name,
      targetPaise,
      allocatedPaise,
      targetDate,
      contributions: contributions ?? [],
      createdAt,
      updatedAt,
    })),
    tasks: tasks.map(
      ({ id, name, summary, description, notes, deadline, status, statusSource, statusBeforeDelay, completedAt, createdAt, updatedAt }) => ({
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
      }),
    ),
    wardrobeItems: wardrobeItems.map(({ id, name, category, colour, brand, size, occasion, season, photoKey, createdAt, updatedAt }) => ({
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
    outfits: outfits.map(({ id, name, itemIds, occasion, favourite, createdAt, updatedAt }) => ({
      id,
      name,
      itemIds,
      occasion,
      favourite,
      createdAt,
      updatedAt,
    })),
    transactionImports: transactionImports.map(({ id, fileName, importedAt, rowsImported, rowsSkipped, duplicatesSkipped }) => ({
      id,
      fileName,
      importedAt,
      rowsImported,
      rowsSkipped,
      duplicatesSkipped,
    })),
    pbAccounts: pbAccounts.map(({ id, accountName, bankName, accountNumber, createdAt, updatedAt }) => ({
      id,
      accountName,
      bankName,
      accountNumber,
      createdAt,
      updatedAt,
    })),
    pbEntries: pbEntries.map(
      ({
        id,
        accountId,
        date,
        chequeNo,
        bankName,
        particulars,
        withdrawals,
        deposits,
        drCr,
        balance,
        amount,
        tds,
        netAmount,
        sourceFileName,
        sourcePage,
        isOverlap,
        createdAt,
        updatedAt,
      }) => ({
        id,
        accountId,
        date,
        chequeNo,
        bankName,
        particulars,
        withdrawals,
        deposits,
        drCr,
        balance,
        amount,
        tds,
        netAmount,
        sourceFileName,
        sourcePage,
        isOverlap,
        createdAt,
        updatedAt,
      }),
    ),
  };

  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="wellnest-export-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'private, no-store',
    },
  });
});
