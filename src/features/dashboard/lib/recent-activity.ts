import type { TransactionRecord } from '@/features/finance/types/finance.types';
import type { TaskRecord } from '@/features/tasks/types/task.types';
import type { ClothingItemRecord, OutfitRecord } from '@/features/wardrobe/types/wardrobe.types';

export type RecentActivityItem = {
  id: string;
  kind: 'transaction' | 'task' | 'wardrobe' | 'outfit';
  title: string;
  detail: string;
  href: string;
  at: Date;
};

type BuildRecentActivityInput = {
  transactions: TransactionRecord[];
  tasks: TaskRecord[];
  items: ClothingItemRecord[];
  outfits: OutfitRecord[];
  limit?: number;
};

export function buildRecentActivity({
  transactions,
  tasks,
  items,
  outfits,
  limit = 6,
}: BuildRecentActivityInput): RecentActivityItem[] {
  const entries: RecentActivityItem[] = [
    ...transactions.map((transaction) => ({
      id: `tx-${transaction.id}`,
      kind: 'transaction' as const,
      title: transaction.description || transaction.category,
      detail: `${transaction.type === 'income' ? 'Income' : transaction.type === 'expense' ? 'Expense' : 'Transfer'} · ${transaction.category}`,
      href: `/finances?q=${encodeURIComponent(transaction.description || transaction.category)}`,
      at: transaction.updatedAt,
    })),
    ...tasks.map((task) => ({
      id: `task-${task.id}`,
      kind: 'task' as const,
      title: task.name,
      detail: task.status === 'completed' ? 'Completed task' : task.status === 'delayed' ? 'Delayed task' : 'Task updated',
      href: `/tasks?status=${task.status === 'completed' ? 'completed' : 'open'}&q=${encodeURIComponent(task.name)}`,
      at: task.updatedAt,
    })),
    ...items.map((item) => ({
      id: `item-${item.id}`,
      kind: 'wardrobe' as const,
      title: item.name,
      detail: item.colour ? `Wardrobe item · ${item.colour}` : 'Wardrobe item',
      href: `/wardrobe?q=${encodeURIComponent(item.name)}`,
      at: item.updatedAt,
    })),
    ...outfits.map((outfit) => ({
      id: `outfit-${outfit.id}`,
      kind: 'outfit' as const,
      title: outfit.name,
      detail: outfit.favourite ? 'Favourite outfit' : 'Saved outfit',
      href: `/wardrobe?oq=${encodeURIComponent(outfit.name)}#outfits`,
      at: outfit.updatedAt,
    })),
  ];

  return entries
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, limit);
}
