import { TASK_STATUSES, type TaskStatus } from '@/features/tasks/types/task.types';

export type TaskFilter = 'open' | 'all' | TaskStatus;
export type TaskDeadlineFilter = 'all' | 'today' | 'upcoming' | 'overdue' | 'none';
export type TaskSort = 'deadline-asc' | 'deadline-desc' | 'name-asc';
export type TaskFilters = {
  status: TaskFilter;
  query: string;
  deadline: TaskDeadlineFilter;
  sort: TaskSort;
};

type SearchParams = Record<string, string | string[] | undefined>;

const TASK_FILTERS: readonly string[] = ['open', 'all', ...TASK_STATUSES];

export function parseTaskFilter(params: SearchParams): TaskFilters {
  const value = Array.isArray(params.status) ? params.status[0] : params.status;
  const query = Array.isArray(params.q) ? params.q[0] : params.q;
  const deadline = Array.isArray(params.deadline) ? params.deadline[0] : params.deadline;
  const sort = Array.isArray(params.sort) ? params.sort[0] : params.sort;
  return {
    status: value && TASK_FILTERS.includes(value) ? (value as TaskFilter) : 'open',
    query: query?.trim().slice(0, 100) ?? '',
    deadline: deadline === 'today' || deadline === 'upcoming' || deadline === 'overdue' || deadline === 'none'
      ? deadline
      : 'all',
    sort: sort === 'deadline-desc' || sort === 'name-asc' ? sort : 'deadline-asc',
  };
}
