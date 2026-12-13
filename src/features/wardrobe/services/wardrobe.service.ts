import 'server-only';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { ItemFilter, OutfitFilter } from '@/features/wardrobe/lib/filters';
import { itemInputSchema, outfitInputSchema } from '@/features/wardrobe/schemas/wardrobe.schema';
import type { ClothingItemRecord, OutfitRecord } from '@/features/wardrobe/types/wardrobe.types';
import { DomainError } from '@/lib/errors/domain-error';
import { getPlaceholderStore } from '@/lib/placeholder/store';
import { deletePhoto, savePhoto } from '@/lib/storage/photo-storage';

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new DomainError(result.error.issues[0]?.message ?? 'Check the form and try again.');
  }
  return result.data;
}

function findOwnedItem(userId: string, itemId: string): ClothingItemRecord {
  const item = getPlaceholderStore().clothingItems.find(
    (candidate) => candidate.id === itemId && candidate.userId === userId,
  );
  if (!item) throw new DomainError('That item was not found.');
  return item;
}

function findOwnedOutfit(userId: string, outfitId: string): OutfitRecord {
  const outfit = getPlaceholderStore().outfits.find(
    (candidate) => candidate.id === outfitId && candidate.userId === userId,
  );
  if (!outfit) throw new DomainError('That outfit was not found.');
  return outfit;
}

export function listItems(userId: string, filter: ItemFilter): ClothingItemRecord[] {
  const query = filter.query.toLocaleLowerCase();
  const colour = filter.colour.toLocaleLowerCase();
  const items = getPlaceholderStore().clothingItems.filter((item) =>
    item.userId === userId &&
    (filter.category === 'all' || item.category === filter.category) &&
    (!query || [item.name, item.brand, item.colour, item.size].some((value) => value.toLocaleLowerCase().includes(query))) &&
    (!colour || item.colour.toLocaleLowerCase().includes(colour)) &&
    (filter.occasion === 'all' || item.occasion === filter.occasion) &&
    (filter.season === 'all' || item.season === filter.season),
  );
  return items.sort((a, b) => {
    if (filter.sort === 'name-desc') return b.name.localeCompare(a.name);
    if (filter.sort === 'category') return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name);
  });
}

export function listOutfits(userId: string, filter: OutfitFilter = { query: '', occasion: 'all' }): OutfitRecord[] {
  const query = filter.query.toLocaleLowerCase();
  const store = getPlaceholderStore();
  return store
    .outfits.filter((outfit) =>
      outfit.userId === userId &&
      (!query ||
        outfit.name.toLocaleLowerCase().includes(query) ||
        outfit.itemIds.some((itemId) =>
          store.clothingItems.some(
            (item) => item.userId === userId && item.id === itemId && item.name.toLocaleLowerCase().includes(query),
          ),
        )) &&
      (filter.occasion === 'all' || outfit.occasion === filter.occasion),
    )
    .sort((a, b) => Number(b.favourite) - Number(a.favourite) || b.createdAt.getTime() - a.createdAt.getTime());
}

/** Lets the photo route confirm that a storage key belongs to one of this user's items. */
export function isOwnedPhoto(userId: string, photoKey: string): boolean {
  return getPlaceholderStore().clothingItems.some((item) => item.userId === userId && item.photoKey === photoKey);
}

export async function createItem(userId: string, input: unknown, photo: File | null): Promise<void> {
  const data = validate(itemInputSchema, input);
  const photoKey = photo ? await savePhoto(photo) : null;
  const now = new Date();

  getPlaceholderStore().clothingItems.push({
    id: randomUUID(),
    userId,
    name: data.name,
    category: data.category,
    colour: data.colour,
    brand: data.brand,
    size: data.size,
    occasion: data.occasion === '' ? null : data.occasion,
    season: data.season === '' ? null : data.season,
    photoKey,
    createdAt: now,
    updatedAt: now,
  });
}

export async function updateItem(
  userId: string,
  itemId: string,
  input: unknown,
  photo: File | null,
  removePhoto: boolean,
): Promise<void> {
  const item = findOwnedItem(userId, itemId);
  const data = validate(itemInputSchema, input);

  const nextPhotoKey = photo ? await savePhoto(photo) : removePhoto ? null : item.photoKey;
  if (item.photoKey && item.photoKey !== nextPhotoKey) await deletePhoto(item.photoKey);

  Object.assign(item, {
    name: data.name,
    category: data.category,
    colour: data.colour,
    brand: data.brand,
    size: data.size,
    occasion: data.occasion === '' ? null : data.occasion,
    season: data.season === '' ? null : data.season,
    photoKey: nextPhotoKey,
    updatedAt: new Date(),
  });
}

export async function deleteItem(userId: string, itemId: string): Promise<void> {
  const store = getPlaceholderStore();
  const item = findOwnedItem(userId, itemId);

  store.clothingItems = store.clothingItems.filter((candidate) => candidate.id !== item.id);
  store.outfits.forEach((outfit) => {
    if (outfit.userId === userId) outfit.itemIds = outfit.itemIds.filter((id) => id !== item.id);
  });
  if (item.photoKey) await deletePhoto(item.photoKey);
}

export function createOutfit(userId: string, input: unknown): void {
  const data = validate(outfitInputSchema, input);
  const itemIds = [...new Set(data.itemIds)];
  const ownedItemIds = new Set(
    getPlaceholderStore()
      .clothingItems.filter((item) => item.userId === userId)
      .map((item) => item.id),
  );
  if (!itemIds.every((id) => ownedItemIds.has(id))) throw new DomainError('Some of those items were not found.');

  const now = new Date();
  getPlaceholderStore().outfits.push({
    id: randomUUID(),
    userId,
    name: data.name,
    itemIds,
    occasion: data.occasion === '' ? null : data.occasion,
    favourite: false,
    createdAt: now,
    updatedAt: now,
  });
}

export function updateOutfit(userId: string, outfitId: string, input: unknown): void {
  const outfit = findOwnedOutfit(userId, outfitId);
  const data = validate(outfitInputSchema, input);
  const itemIds = [...new Set(data.itemIds)];
  const ownedItemIds = new Set(
    getPlaceholderStore().clothingItems
      .filter((item) => item.userId === userId)
      .map((item) => item.id),
  );
  if (!itemIds.every((id) => ownedItemIds.has(id))) throw new DomainError('Some of those items were not found.');

  Object.assign(outfit, {
    name: data.name,
    itemIds,
    occasion: data.occasion === '' ? null : data.occasion,
    updatedAt: new Date(),
  });
}

export function toggleOutfitFavourite(userId: string, outfitId: string): void {
  const outfit = findOwnedOutfit(userId, outfitId);
  outfit.favourite = !outfit.favourite;
  outfit.updatedAt = new Date();
}

export function deleteOutfit(userId: string, outfitId: string): void {
  const store = getPlaceholderStore();
  const outfit = findOwnedOutfit(userId, outfitId);
  store.outfits = store.outfits.filter((candidate) => candidate.id !== outfit.id);
}
