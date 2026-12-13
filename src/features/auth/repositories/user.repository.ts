import 'server-only';
import { getPlaceholderStore } from '@/lib/placeholder/store';
import type { UserRecord } from '../types/auth.types';

export const userRepository = {
  findById(userId: string): UserRecord | undefined {
    return getPlaceholderStore().users.find((user) => user.id === userId);
  },

  findByUsername(username: string): UserRecord | undefined {
    return getPlaceholderStore().users.find((user) => user.username === username);
  },

  insert(user: UserRecord): void {
    getPlaceholderStore().users.push(user);
  },

  updateUsername(userId: string, username: string): void {
    const user = this.findById(userId);
    if (!user) return;
    user.username = username;
    user.updatedAt = new Date();
  },

  updatePassword(userId: string, passwordHash: string): void {
    const user = this.findById(userId);
    if (!user) return;
    user.passwordHash = passwordHash;
    user.updatedAt = new Date();
  },

  updateTimezone(userId: string, timezone: string): void {
    const user = getPlaceholderStore().users.find((candidate) => candidate.id === userId);
    if (!user) return;
    user.timezone = timezone;
    user.updatedAt = new Date();
  },
};
