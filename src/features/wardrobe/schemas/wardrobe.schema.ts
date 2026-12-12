import { z } from 'zod';
import { CLOTHING_CATEGORIES, OCCASIONS, SEASONS } from '@/features/wardrobe/types/wardrobe.types';

export const itemInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter an item name.').max(80, 'Keep the name under 80 characters.'),
  category: z.enum(CLOTHING_CATEGORIES),
  colour: z.string().trim().max(40, 'Keep the colour under 40 characters.'),
  brand: z.string().trim().max(60, 'Keep the brand under 60 characters.'),
  size: z.string().trim().max(20, 'Keep the size under 20 characters.'),
  occasion: z.union([z.enum(OCCASIONS), z.literal('')]),
  season: z.union([z.enum(SEASONS), z.literal('')]),
});

export const outfitInputSchema = z.object({
  name: z.string().trim().min(1, 'Name the outfit.').max(60, 'Keep the name under 60 characters.'),
  itemIds: z.array(z.string().min(1)).min(1, 'Pick at least one item.').max(20, 'An outfit can hold up to 20 items.'),
  occasion: z.union([z.enum(OCCASIONS), z.literal('')]),
});

export type ItemFormValues = z.infer<typeof itemInputSchema>;
