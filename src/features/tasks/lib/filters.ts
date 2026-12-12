import { TASK_STATUSES, type TaskStatus } from '@/features/tasks/types/task.types';

export type TaskFilter = 'open' | 'all' | TaskStatus;

type SearchParams = Record<string, string | string[] | undefined>;

const TASK_FILTERS: readonly string[] = ['open', 'all', ...TASK_STATUSES];

export function parseTaskFilter(params: SearchParams): TaskFilter {
  const value = Array.isArray(params.status) ? params.status[0] : params.status;
  return value && TASK_FILTERS.includes(value) ? (value as TaskFilter) : 'open';
}
