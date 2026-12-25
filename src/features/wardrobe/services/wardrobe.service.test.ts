import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { EMPTY_ITEM_FILTER } from '@/features/wardrobe/lib/filters';
import {
  createItem,
  createOutfit,
  deleteItem,
  listItems,
  listOutfits,
  toggleOutfitFavourite,
} from '@/features/wardrobe/services/wardrobe.service';
import { getPlaceholderStore } from '@/lib/placeholder/store';

describe('wardrobe service user isolation', () => {
  beforeEach(() => {
    vi.stubEnv('MONGODB_URI', '');
    const store = getPlaceholderStore();
    store.clothingItems = [];
    store.outfits = [];
  });

  it('prevents cross-user outfit references and strips deleted items from outfits', async () => {
    await createItem('user-a', { name: 'White Shirt', category: 'shirt', colour: 'White', brand: '', size: 'M', occasion: 'work', season: '' }, null);
    await createItem('user-b', { name: 'Blue Shirt', category: 'shirt', colour: 'Blue', brand: '', size: 'L', occasion: 'work', season: '' }, null);

    const [itemA] = await listItems('user-a', EMPTY_ITEM_FILTER);
    const [itemB] = await listItems('user-b', EMPTY_ITEM_FILTER);

    await expect(
      createOutfit('user-a', { name: 'Bad outfit', occasion: 'work', itemIds: [itemB!.id] }),
    ).rejects.toThrow('Some of those items were not found.');

    await createOutfit('user-a', { name: 'Office look', occasion: 'work', itemIds: [itemA!.id] });
    const [outfitA] = await listOutfits('user-a');
    await expect(toggleOutfitFavourite('user-b', outfitA!.id)).rejects.toThrow('That outfit was not found.');

    await deleteItem('user-a', itemA!.id);
    expect((await listOutfits('user-a'))[0]?.itemIds).toEqual([]);
  });
});
