import { CLOTHING_CATEGORIES, type ClothingCategory } from '@/features/wardrobe/types/wardrobe.types';

export type ItemFilter = 'all' | ClothingCategory;

type SearchParams = Record<string, string | string[] | undefined>;

export function parseItemFilter(params: SearchParams): ItemFilter {
  const value = Array.isArray(params.category) ? params.category[0] : params.category;
  return value && (CLOTHING_CATEGORIES as readonly string[]).includes(value) ? (value as ClothingCategory) : 'all';
}
