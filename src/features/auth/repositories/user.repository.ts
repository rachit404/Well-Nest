import 'server-only';
import { getPlaceholderStore } from '@/lib/placeholder/store';
import type { UserRecord } from '../types/auth.types';

export const userRepository = {
  findByUsername(username: string): UserRecord | undefined {
    return getPlaceholderStore().users.find((user) => user.username === username);
  },

  insert(user: UserRecord): void {
    getPlaceholderStore().users.push(user);
  },

  updateTimezone(userId: string, timezone: string): void {
    const user = getPlaceholderStore().users.find((candidate) => candidate.id === userId);
    if (!user) return;
    user.timezone = timezone;
    user.updatedAt = new Date();
  },
};
