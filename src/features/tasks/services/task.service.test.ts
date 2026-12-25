import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { createTask, deleteTasks, listTasks } from '@/features/tasks/services/task.service';
import { getPlaceholderStore } from '@/lib/placeholder/store';

describe('deleteTasks', () => {
  beforeEach(() => {
    vi.stubEnv('MONGODB_URI', '');
    getPlaceholderStore().tasks = [];
  });

  it('deletes only the selected tasks belonging to the user', async () => {
    await createTask('user-a', { name: 'One', summary: '', description: '', notes: '', deadline: '', status: 'not-started' }, '2026-12-25');
    await createTask('user-a', { name: 'Two', summary: '', description: '', notes: '', deadline: '', status: 'not-started' }, '2026-12-25');
    await createTask('user-b', { name: 'Other user', summary: '', description: '', notes: '', deadline: '', status: 'not-started' }, '2026-12-25');

    const userATasks = await listTasks('user-a', { status: 'all', query: '', deadline: 'all', sort: 'name-asc' }, '2026-12-25');
    const userBTasks = await listTasks('user-b', { status: 'all', query: '', deadline: 'all', sort: 'name-asc' }, '2026-12-25');

    await expect(deleteTasks('user-a', [userBTasks[0]!.id])).rejects.toThrow('That task was not found.');

    await deleteTasks('user-a', [userATasks[0]!.id]);
    expect(
      (await listTasks('user-a', { status: 'all', query: '', deadline: 'all', sort: 'name-asc' }, '2026-12-25')).map((t) => t.name),
    ).toEqual(['Two']);
    expect(
      await listTasks('user-b', { status: 'all', query: '', deadline: 'all', sort: 'name-asc' }, '2026-12-25'),
    ).toHaveLength(1);
  });
});
