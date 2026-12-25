import { describe, expect, it } from 'vitest';
import { buildRecentActivity } from '@/features/dashboard/lib/recent-activity';

describe('buildRecentActivity', () => {
  it('merges cross-module records newest-first and respects the limit', () => {
    const t1 = new Date('2026-12-20T09:00:00Z');
    const t2 = new Date('2026-12-21T09:00:00Z');
    const t3 = new Date('2026-12-22T09:00:00Z');
    const t4 = new Date('2026-12-23T09:00:00Z');

    const result = buildRecentActivity({
      transactions: [
        {
          id: '1',
          userId: 'u1',
          type: 'expense',
          amountPaise: 50000,
          occurredOn: '2026-12-20',
          category: 'Food',
          accountId: 'a1',
          destinationAccountId: null,
          paymentMethod: 'upi',
          description: 'Groceries',
          createdAt: t1,
          updatedAt: t1,
        },
      ],
      tasks: [
        {
          id: '2',
          userId: 'u1',
          name: 'Pay rent',
          summary: '',
          description: '',
          notes: '',
          deadline: '2026-12-25',
          status: 'delayed',
          statusSource: 'system',
          statusBeforeDelay: 'not-started',
          completedAt: null,
          createdAt: t2,
          updatedAt: t2,
        },
      ],
      items: [
        {
          id: '3',
          userId: 'u1',
          name: 'White shirt',
          category: 'shirt',
          colour: 'White',
          brand: '',
          size: 'M',
          occasion: 'work',
          season: null,
          photoKey: null,
          createdAt: t3,
          updatedAt: t3,
        },
      ],
      outfits: [
        {
          id: '4',
          userId: 'u1',
          name: 'Friday smart casual',
          itemIds: ['3'],
          occasion: 'work',
          favourite: true,
          createdAt: t4,
          updatedAt: t4,
        },
      ],
      limit: 3,
    });

    expect(result.map((entry) => entry.id)).toEqual(['outfit-4', 'item-3', 'task-2']);
    expect(result[0]?.detail).toBe('Favourite outfit');
    expect(result[2]?.detail).toBe('Delayed task');
  });
});
