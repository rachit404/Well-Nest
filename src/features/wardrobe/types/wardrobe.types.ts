export const CLOTHING_CATEGORIES = [
  'shirt',
  't-shirt',
  'trousers',
  'jeans',
  'shoes',
  'jacket',
  'accessory',
  'other',
] as const;
export type ClothingCategory = (typeof CLOTHING_CATEGORIES)[number];

export const CLOTHING_CATEGORY_LABELS: Record<ClothingCategory, string> = {
  shirt: 'Shirts',
  't-shirt': 'T-shirts',
  trousers: 'Trousers',
  jeans: 'Jeans',
  shoes: 'Shoes',
  jacket: 'Jackets',
  accessory: 'Accessories',
  other: 'Other',
};

export const OCCASIONS = ['casual', 'work', 'formal', 'party', 'sport'] as const;
export type Occasion = (typeof OCCASIONS)[number];

export const OCCASION_LABELS: Record<Occasion, string> = {
  casual: 'Casual',
  work: 'Work',
  formal: 'Formal',
  party: 'Party',
  sport: 'Sport',
};

export const SEASONS = ['summer', 'winter', 'monsoon', 'all-season'] as const;
export type Season = (typeof SEASONS)[number];

export const SEASON_LABELS: Record<Season, string> = {
  summer: 'Summer',
  winter: 'Winter',
  monsoon: 'Monsoon',
  'all-season': 'All season',
};

export type ClothingItemRecord = {
  id: string;
  userId: string;
  name: string;
  category: ClothingCategory;
  colour: string;
  brand: string;
  size: string;
  occasion: Occasion | null;
  season: Season | null;
  /** Storage key for the uploaded photo, or null when the item has no photo. */
  photoKey: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type OutfitRecord = {
  id: string;
  userId: string;
  name: string;
  itemIds: string[];
  occasion: Occasion | null;
  favourite: boolean;
  createdAt: Date;
  updatedAt: Date;
};
