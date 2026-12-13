import {
  CLOTHING_CATEGORIES,
  OCCASIONS,
  SEASONS,
  type ClothingCategory,
  type Occasion,
  type Season,
} from '@/features/wardrobe/types/wardrobe.types';

export type ItemFilter = {
  category: 'all' | ClothingCategory;
  query: string;
  colour: string;
  occasion: 'all' | Occasion;
  season: 'all' | Season;
  sort: 'name-asc' | 'name-desc' | 'category';
};

export type OutfitFilter = {
  query: string;
  occasion: 'all' | Occasion;
};

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseItemFilter(params: SearchParams): ItemFilter {
  const category = firstValue(params.category);
  const occasion = firstValue(params.occasion);
  const season = firstValue(params.season);
  const sort = firstValue(params.sort);
  return {
    category: category && (CLOTHING_CATEGORIES as readonly string[]).includes(category)
      ? category as ClothingCategory
      : 'all',
    query: firstValue(params.q)?.trim().slice(0, 100) ?? '',
    colour: firstValue(params.colour)?.trim().slice(0, 40) ?? '',
    occasion: occasion && (OCCASIONS as readonly string[]).includes(occasion) ? occasion as Occasion : 'all',
    season: season && (SEASONS as readonly string[]).includes(season) ? season as Season : 'all',
    sort: sort === 'name-desc' || sort === 'category' ? sort : 'name-asc',
  };
}

export function parseOutfitFilter(params: SearchParams): OutfitFilter {
  const occasion = firstValue(params.outfitOccasion);
  return {
    query: firstValue(params.outfitQ)?.trim().slice(0, 100) ?? '',
    occasion: occasion && (OCCASIONS as readonly string[]).includes(occasion) ? occasion as Occasion : 'all',
  };
}

export const EMPTY_ITEM_FILTER: ItemFilter = {
  category: 'all',
  query: '',
  colour: '',
  occasion: 'all',
  season: 'all',
  sort: 'name-asc',
};
