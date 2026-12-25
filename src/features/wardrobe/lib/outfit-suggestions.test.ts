import { describe, expect, it } from 'vitest';
import { suggestOutfits } from '@/features/wardrobe/lib/outfit-suggestions';
import type { ClothingItemRecord } from '@/features/wardrobe/types/wardrobe.types';

const now = new Date('2026-12-25T00:00:00Z');

function makeItem(overrides: Partial<ClothingItemRecord> & Pick<ClothingItemRecord, 'id' | 'name' | 'category'>): ClothingItemRecord {
  return {
    userId: 'u1',
    colour: '',
    brand: '',
    size: '',
    occasion: null,
    season: null,
    photoKey: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('suggestOutfits', () => {
  it('combines only owned items and prioritizes matching occasion and neutral harmony', () => {
    const items = [
      makeItem({ id: 'top-1', name: 'White Shirt', category: 'shirt', colour: 'White', occasion: 'work', season: 'all-season' }),
      makeItem({ id: 'top-2', name: 'Neon Tee', category: 't-shirt', colour: 'Lime', occasion: 'sport', season: 'summer' }),
      makeItem({ id: 'bot-1', name: 'Navy Chinos', category: 'trousers', colour: 'Navy', occasion: 'work', season: 'all-season' }),
      makeItem({ id: 'shoe-1', name: 'Brown Loafers', category: 'shoes', colour: 'Brown', occasion: 'work', season: 'all-season' }),
    ];

    const results = suggestOutfits(items, { occasion: 'work', limit: 3 });
    expect(results).toHaveLength(1);
    expect(results[0]?.items.map((item) => item.id)).toEqual(['top-1', 'bot-1', 'shoe-1']);
    expect(results[0]?.reason).toContain('Work ready');
    expect(results[0]?.reason).toContain('neutral palette');
  });

  it('returns empty when no top and bottom pair is available', () => {
    const items = [makeItem({ id: 'shoe-1', name: 'Sneakers', category: 'shoes', colour: 'White' })];
    expect(suggestOutfits(items)).toEqual([]);
  });
});
