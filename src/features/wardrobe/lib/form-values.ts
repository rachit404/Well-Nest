import type { ItemFormValues } from '@/features/wardrobe/schemas/wardrobe.schema';
import type { ClothingItemRecord } from '@/features/wardrobe/types/wardrobe.types';

export function emptyItemFormValues(): ItemFormValues {
  return {
    name: '',
    category: 'shirt',
    colour: '',
    brand: '',
    size: '',
    occasion: '',
    season: '',
  };
}

export function toItemFormValues(item: ClothingItemRecord): ItemFormValues {
  return {
    name: item.name,
    category: item.category,
    colour: item.colour,
    brand: item.brand,
    size: item.size,
    occasion: item.occasion ?? '',
    season: item.season ?? '',
  };
}
