import 'server-only';
import mongoose, { Schema } from 'mongoose';
import {
  CLOTHING_CATEGORIES,
  OCCASIONS,
  SEASONS,
  type ClothingItemRecord,
  type OutfitRecord,
} from '@/features/wardrobe/types/wardrobe.types';
import { getServerEnv } from '@/lib/config/env';
import { connectToDatabase } from '@/lib/database/mongodb';
import { getPlaceholderStore } from '@/lib/placeholder/store';

function isMongoConfigured(): boolean {
  return getServerEnv().MONGODB_URI !== undefined;
}

type ItemDoc = ClothingItemRecord & { _id: mongoose.Types.ObjectId };
type OutfitDoc = OutfitRecord & { _id: mongoose.Types.ObjectId };

const itemSchema = new Schema<ItemDoc>(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    category: { type: String, enum: CLOTHING_CATEGORIES, required: true },
    colour: { type: String, default: '' },
    brand: { type: String, default: '' },
    size: { type: String, default: '' },
    occasion: { type: String, enum: [...OCCASIONS, null], default: null },
    season: { type: String, enum: [...SEASONS, null], default: null },
    photoKey: { type: String, default: null },
  },
  { timestamps: true },
);

const outfitSchema = new Schema<OutfitDoc>(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    itemIds: { type: [String], default: [] },
    occasion: { type: String, enum: [...OCCASIONS, null], default: null },
    favourite: { type: Boolean, default: false },
  },
  { timestamps: true },
);

async function getModels() {
  await connectToDatabase();
  return {
    Item: (mongoose.models.WellNestClothingItem as mongoose.Model<ItemDoc> | undefined)
      ?? mongoose.model<ItemDoc>('WellNestClothingItem', itemSchema),
    Outfit: (mongoose.models.WellNestOutfit as mongoose.Model<OutfitDoc> | undefined)
      ?? mongoose.model<OutfitDoc>('WellNestOutfit', outfitSchema),
  };
}

function toItem(doc: ItemDoc): ClothingItemRecord {
  return {
    id: doc.id,
    userId: doc.userId,
    name: doc.name,
    category: doc.category,
    colour: doc.colour ?? '',
    brand: doc.brand ?? '',
    size: doc.size ?? '',
    occasion: doc.occasion ?? null,
    season: doc.season ?? null,
    photoKey: doc.photoKey ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function toOutfit(doc: OutfitDoc): OutfitRecord {
  return {
    id: doc.id,
    userId: doc.userId,
    name: doc.name,
    itemIds: doc.itemIds ?? [],
    occasion: doc.occasion ?? null,
    favourite: Boolean(doc.favourite),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const wardrobeRepository = {
  async listItems(userId: string): Promise<ClothingItemRecord[]> {
    if (!isMongoConfigured()) return getPlaceholderStore().clothingItems.filter((item) => item.userId === userId);
    const { Item } = await getModels();
    const rows = await Item.find({ userId }).lean();
    return (rows as ItemDoc[]).map(toItem);
  },

  async findItem(userId: string, itemId: string): Promise<ClothingItemRecord | undefined> {
    if (!isMongoConfigured()) {
      return getPlaceholderStore().clothingItems.find((item) => item.id === itemId && item.userId === userId);
    }
    const { Item } = await getModels();
    const row = await Item.findOne({ id: itemId, userId }).lean();
    return row ? toItem(row as ItemDoc) : undefined;
  },

  async hasPhotoKey(userId: string, photoKey: string): Promise<boolean> {
    if (!isMongoConfigured()) {
      return getPlaceholderStore().clothingItems.some((item) => item.userId === userId && item.photoKey === photoKey);
    }
    const { Item } = await getModels();
    return (await Item.exists({ userId, photoKey })) !== null;
  },

  async insertItem(record: ClothingItemRecord): Promise<void> {
    if (!isMongoConfigured()) {
      getPlaceholderStore().clothingItems.push(record);
      return;
    }
    const { Item } = await getModels();
    await Item.create(record);
  },

  async updateItem(userId: string, itemId: string, patch: Partial<ClothingItemRecord>): Promise<void> {
    if (!isMongoConfigured()) {
      const item = getPlaceholderStore().clothingItems.find((candidate) => candidate.id === itemId && candidate.userId === userId);
      if (item) Object.assign(item, patch);
      return;
    }
    const { Item } = await getModels();
    await Item.updateOne({ id: itemId, userId }, { $set: patch });
  },

  async deleteItem(userId: string, itemId: string): Promise<void> {
    if (!isMongoConfigured()) {
      const store = getPlaceholderStore();
      store.clothingItems = store.clothingItems.filter((item) => !(item.id === itemId && item.userId === userId));
      store.outfits.forEach((outfit) => {
        if (outfit.userId === userId) outfit.itemIds = outfit.itemIds.filter((id) => id !== itemId);
      });
      return;
    }
    const { Item, Outfit } = await getModels();
    await Item.deleteOne({ id: itemId, userId });
    await Outfit.updateMany({ userId }, { $pull: { itemIds: itemId } });
  },

  async listOutfits(userId: string): Promise<OutfitRecord[]> {
    if (!isMongoConfigured()) return getPlaceholderStore().outfits.filter((outfit) => outfit.userId === userId);
    const { Outfit } = await getModels();
    const rows = await Outfit.find({ userId }).lean();
    return (rows as OutfitDoc[]).map(toOutfit);
  },

  async findOutfit(userId: string, outfitId: string): Promise<OutfitRecord | undefined> {
    if (!isMongoConfigured()) {
      return getPlaceholderStore().outfits.find((outfit) => outfit.id === outfitId && outfit.userId === userId);
    }
    const { Outfit } = await getModels();
    const row = await Outfit.findOne({ id: outfitId, userId }).lean();
    return row ? toOutfit(row as OutfitDoc) : undefined;
  },

  async insertOutfit(record: OutfitRecord): Promise<void> {
    if (!isMongoConfigured()) {
      getPlaceholderStore().outfits.push(record);
      return;
    }
    const { Outfit } = await getModels();
    await Outfit.create(record);
  },

  async updateOutfit(userId: string, outfitId: string, patch: Partial<OutfitRecord>): Promise<void> {
    if (!isMongoConfigured()) {
      const outfit = getPlaceholderStore().outfits.find((candidate) => candidate.id === outfitId && candidate.userId === userId);
      if (outfit) Object.assign(outfit, patch);
      return;
    }
    const { Outfit } = await getModels();
    await Outfit.updateOne({ id: outfitId, userId }, { $set: patch });
  },

  async deleteOutfit(userId: string, outfitId: string): Promise<void> {
    if (!isMongoConfigured()) {
      const store = getPlaceholderStore();
      store.outfits = store.outfits.filter((outfit) => !(outfit.id === outfitId && outfit.userId === userId));
      return;
    }
    const { Outfit } = await getModels();
    await Outfit.deleteOne({ id: outfitId, userId });
  },
};
