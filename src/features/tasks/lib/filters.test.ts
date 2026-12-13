import { describe, expect, it } from 'vitest';
import { parseTaskFilter } from '@/features/tasks/lib/filters';

describe('parseTaskFilter', () => {
  it('parses task search and deadline controls', () => {
    expect(parseTaskFilter({
      status: 'open',
      q: '  dentist ',
      deadline: 'upcoming',
      sort: 'name-asc',
    })).toEqual({
      status: 'open',
      query: 'dentist',
      deadline: 'upcoming',
      sort: 'name-asc',
    });
  });

  it('uses safe defaults for unsupported values', () => {
    expect(parseTaskFilter({ status: 'unknown', deadline: 'tomorrow', sort: 'random' })).toEqual({
      status: 'open',
      query: '',
      deadline: 'all',
      sort: 'deadline-asc',
    });
  });
});
