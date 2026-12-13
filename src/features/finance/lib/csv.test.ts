import { describe, expect, it } from 'vitest';
import { escapeCsvCell, parseCsv } from '@/features/finance/lib/csv';

describe('parseCsv', () => {
  it('handles commas, quotes, and Windows line endings', () => {
    expect(parseCsv('date,description\r\n2026-01-02,"Cafe, ""Central"""')).toEqual([
      ['date', 'description'],
      ['2026-01-02', 'Cafe, "Central"'],
    ]);
  });

  it('preserves newlines inside quoted fields', () => {
    expect(parseCsv('description\n"first line\nsecond line"')).toEqual([
      ['description'],
      ['first line\nsecond line'],
    ]);
  });

  it('rejects an unclosed quoted field', () => {
    expect(() => parseCsv('date,description\n2026-01-02,"unfinished')).toThrow(
      'The CSV contains an unclosed quoted field.',
    );
  });
});

describe('escapeCsvCell', () => {
  it('quotes cells and neutralizes spreadsheet formulas', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(escapeCsvCell('Cafe "Central"')).toBe('"Cafe ""Central"""');
  });
});
