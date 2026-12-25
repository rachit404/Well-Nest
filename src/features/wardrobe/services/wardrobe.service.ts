import 'server-only';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { ItemFilter, OutfitFilter } from '@/features/wardrobe/lib/filters';
import { wardrobeRepository } from '@/features/wardrobe/repositories/wardrobe.repository';
import { itemInputSchema, outfitInputSchema } from '@/features/wardrobe/schemas/wardrobe.schema';
import type { ClothingItemRecord, OutfitRecord } from '@/features/wardrobe/types/wardrobe.types';
import { DomainError } from '@/lib/errors/domain-error';
import { deletePhoto, savePhoto } from '@/lib/storage/photo-storage';

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new DomainError(result.error.issues[0]?.message ?? 'Check the form and try again.');
  }
  return result.data;
}

async function findOwnedItem(userId: string, itemId: string): Promise<ClothingItemRecord> {
  const item = await wardrobeRepository.findItem(userId, itemId);
  if (!item) throw new DomainError('That item was not found.');
  return item;
}

async function findOwnedOutfit(userId: string, outfitId: string): Promise<OutfitRecord> {
  const outfit = await wardrobeRepository.findOutfit(userId, outfitId);
  if (!outfit) throw new DomainError('That outfit was not found.');
  return outfit;
}

export async function listItems(userId: string, filter: ItemFilter): Promise<ClothingItemRecord[]> {
  const query = filter.query.toLocaleLowerCase();
  const colour = filter.colour.toLocaleLowerCase();
  const items = (await wardrobeRepository.listItems(userId)).filter(
    (item) =>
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

export async function listOutfits(
  userId: string,
  filter: OutfitFilter = { query: '', occasion: 'all' },
): Promise<OutfitRecord[]> {
  const query = filter.query.toLocaleLowerCase();
  const [outfits, items] = await Promise.all([
    wardrobeRepository.listOutfits(userId),
    wardrobeRepository.listItems(userId),
  ]);
  const itemNamesById = new Map(items.map((item) => [item.id, item.name.toLocaleLowerCase()]));

  return outfits
    .filter(
      (outfit) =>
        (!query ||
          outfit.name.toLocaleLowerCase().includes(query) ||
          outfit.itemIds.some((itemId) => itemNamesById.get(itemId)?.includes(query))) &&
        (filter.occasion === 'all' || outfit.occasion === filter.occasion),
    )
    .sort((a, b) => Number(b.favourite) - Number(a.favourite) || b.createdAt.getTime() - a.createdAt.getTime());
}

/** Lets the photo route confirm that a storage key belongs to one of this user's items. */
export async function isOwnedPhoto(userId: string, photoKey: string): Promise<boolean> {
  return wardrobeRepository.hasPhotoKey(userId, photoKey);
}

export async function createItem(userId: string, input: unknown, photo: File | null): Promise<void> {
  const data = validate(itemInputSchema, input);
  const photoKey = photo ? await savePhoto(photo) : null;
  const now = new Date();

  await wardrobeRepository.insertItem({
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
  const item = await findOwnedItem(userId, itemId);
  const data = validate(itemInputSchema, input);

  const nextPhotoKey = photo ? await savePhoto(photo) : removePhoto ? null : item.photoKey;
  if (item.photoKey && item.photoKey !== nextPhotoKey) await deletePhoto(item.photoKey);

  await wardrobeRepository.updateItem(userId, itemId, {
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
  const item = await findOwnedItem(userId, itemId);
  await wardrobeRepository.deleteItem(userId, item.id);
  if (item.photoKey) await deletePhoto(item.photoKey);
}

export async function createOutfit(userId: string, input: unknown): Promise<void> {
  const data = validate(outfitInputSchema, input);
  const itemIds = [...new Set(data.itemIds)];
  const ownedItemIds = new Set((await wardrobeRepository.listItems(userId)).map((item) => item.id));
  if (!itemIds.every((id) => ownedItemIds.has(id))) throw new DomainError('Some of those items were not found.');

  const now = new Date();
  await wardrobeRepository.insertOutfit({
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

export async function updateOutfit(userId: string, outfitId: string, input: unknown): Promise<void> {
  await findOwnedOutfit(userId, outfitId);
  const data = validate(outfitInputSchema, input);
  const itemIds = [...new Set(data.itemIds)];
  const ownedItemIds = new Set((await wardrobeRepository.listItems(userId)).map((item) => item.id));
  if (!itemIds.every((id) => ownedItemIds.has(id))) throw new DomainError('Some of those items were not found.');

  await wardrobeRepository.updateOutfit(userId, outfitId, {
    name: data.name,
    itemIds,
    occasion: data.occasion === '' ? null : data.occasion,
    updatedAt: new Date(),
  });
}

export async function toggleOutfitFavourite(userId: string, outfitId: string): Promise<void> {
  const outfit = await findOwnedOutfit(userId, outfitId);
  await wardrobeRepository.updateOutfit(userId, outfitId, {
    favourite: !outfit.favourite,
    updatedAt: new Date(),
  });
}

export async function deleteOutfit(userId: string, outfitId: string): Promise<void> {
  const outfit = await findOwnedOutfit(userId, outfitId);
  await wardrobeRepository.deleteOutfit(userId, outfit.id);
}
