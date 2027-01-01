'use server';

import { revalidatePath } from 'next/cache';
import { runAction, type ActionResult } from '@/lib/actions/run-action';
import { requireUser } from '@/lib/auth/session';
import * as wardrobeService from '@/features/wardrobe/services/wardrobe.service';

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value : '';
}

function readPhoto(formData: FormData): File | null {
  const photo = formData.get('photo');
  return photo instanceof File && photo.size > 0 ? photo : null;
}

function readItemFields(formData: FormData) {
  return {
    name: readText(formData, 'name'),
    category: readText(formData, 'category'),
    colour: readText(formData, 'colour'),
    brand: readText(formData, 'brand'),
    size: readText(formData, 'size'),
    occasion: readText(formData, 'occasion'),
    season: readText(formData, 'season'),
  };
}

async function runWardrobeAction(task: (userId: string) => Promise<void> | void): Promise<ActionResult> {
  const user = await requireUser();
  const result = await runAction('/wardrobe', async () => {
    await task(user.id);
  });
  if (result.ok) revalidatePath('/', 'layout');
  return result;
}

export async function createItemAction(formData: FormData): Promise<ActionResult> {
  return runWardrobeAction((userId) =>
    wardrobeService.createItem(userId, readItemFields(formData), readPhoto(formData)),
  );
}

export async function updateItemAction(itemId: string, formData: FormData): Promise<ActionResult> {
  return runWardrobeAction((userId) =>
    wardrobeService.updateItem(
      userId,
      itemId,
      readItemFields(formData),
      readPhoto(formData),
      formData.get('removePhoto') === 'on',
    ),
  );
}

export async function deleteItemAction(itemId: string): Promise<ActionResult> {
  return runWardrobeAction((userId) => wardrobeService.deleteItem(userId, itemId));
}

export async function createOutfitAction(formData: FormData): Promise<ActionResult> {
  const input = {
    name: readText(formData, 'name'),
    occasion: readText(formData, 'occasion'),
    itemIds: formData.getAll('itemIds').filter((value): value is string => typeof value === 'string'),
  };
  return runWardrobeAction((userId) => wardrobeService.createOutfit(userId, input));
}

export async function updateOutfitAction(outfitId: string, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const itemIds = formData.getAll('itemIds').filter((value): value is string => typeof value === 'string');
  const input = {
    name: String(formData.get('name') ?? ''),
    itemIds,
    occasion: String(formData.get('occasion') ?? ''),
  };
  const result = await runAction('/wardrobe', async () => wardrobeService.updateOutfit(user.id, outfitId, input));
  if (result.ok) revalidatePath('/', 'layout');
  return result;
}

export async function toggleOutfitFavouriteAction(outfitId: string): Promise<ActionResult> {
  return runWardrobeAction((userId) => wardrobeService.toggleOutfitFavourite(userId, outfitId));
}

export async function deleteOutfitAction(outfitId: string): Promise<ActionResult> {
  return runWardrobeAction((userId) => wardrobeService.deleteOutfit(userId, outfitId));
}
