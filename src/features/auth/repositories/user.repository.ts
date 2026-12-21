import 'server-only';
import mongoose, { Schema } from 'mongoose';
import { connectToDatabase } from '@/lib/database/mongodb';
import { getServerEnv } from '@/lib/config/env';
import { getPlaceholderStore } from '@/lib/placeholder/store';
import type { UserRecord } from '../types/auth.types';

type UserDocument = UserRecord & { _id: mongoose.Types.ObjectId };

const userSchema = new Schema<UserDocument>(
  {
    id: { type: String, required: true, unique: true },
    username: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    timezone: { type: String, required: true },
  },
  { timestamps: true },
);

function isMongoConfigured(): boolean {
  return getServerEnv().MONGODB_URI !== undefined;
}

async function getUserModel() {
  await connectToDatabase();
  return (mongoose.models.WellNestUser as mongoose.Model<UserDocument> | undefined)
    ?? mongoose.model<UserDocument>('WellNestUser', userSchema);
}

function toUserRecord(record: UserDocument): UserRecord {
  return {
    id: record.id,
    username: record.username,
    passwordHash: record.passwordHash,
    timezone: record.timezone,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export const userRepository = {
  async findById(userId: string): Promise<UserRecord | undefined> {
    if (!isMongoConfigured()) return getPlaceholderStore().users.find((user) => user.id === userId);
    const User = await getUserModel();
    const record = await User.findOne({ id: userId }).lean();
    return record ? toUserRecord(record as UserDocument) : undefined;
  },

  async findByUsername(username: string): Promise<UserRecord | undefined> {
    if (!isMongoConfigured()) return getPlaceholderStore().users.find((user) => user.username === username);
    const User = await getUserModel();
    const record = await User.findOne({ username }).lean();
    return record ? toUserRecord(record as UserDocument) : undefined;
  },

  async insert(user: UserRecord): Promise<void> {
    if (!isMongoConfigured()) {
      getPlaceholderStore().users.push(user);
      return;
    }
    const User = await getUserModel();
    await User.create(user);
  },

  async updateUsername(userId: string, username: string): Promise<void> {
    if (!isMongoConfigured()) {
      const user = getPlaceholderStore().users.find((candidate) => candidate.id === userId);
      if (user) Object.assign(user, { username, updatedAt: new Date() });
      return;
    }
    const User = await getUserModel();
    await User.updateOne({ id: userId }, { $set: { username, updatedAt: new Date() } });
  },

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    if (!isMongoConfigured()) {
      const user = getPlaceholderStore().users.find((candidate) => candidate.id === userId);
      if (user) Object.assign(user, { passwordHash, updatedAt: new Date() });
      return;
    }
    const User = await getUserModel();
    await User.updateOne({ id: userId }, { $set: { passwordHash, updatedAt: new Date() } });
  },

  async updateTimezone(userId: string, timezone: string): Promise<void> {
    if (!isMongoConfigured()) {
      const user = getPlaceholderStore().users.find((candidate) => candidate.id === userId);
      if (user) Object.assign(user, { timezone, updatedAt: new Date() });
      return;
    }
    const User = await getUserModel();
    await User.updateOne({ id: userId }, { $set: { timezone, updatedAt: new Date() } });
  },
};
