/**
 * Dates that belong to a person (deadlines, transaction days) are stored as
 * YYYY-MM-DD strings. Creation timestamps are stored as Date values.
 */
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type IsoDateParts = { year: number; month: number; day: number };

function parseIsoDate(value: string): IsoDateParts {
  const [year = 0, month = 0, day = 0] = value.split('-').map(Number);
  return { year, month, day };
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const { year, month, day } = parseIsoDate(value);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function addDaysToIsoDate(value: string, days: number): string {
  const { year, month, day } = parseIsoDate(value);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function startOfMonthIsoDate(value: string): string {
  return `${value.slice(0, 8)}01`;
}

export function monthKey(value: string): string {
  return value.slice(0, 7);
}

export function formatIsoDate(value: string): string {
  const { year, month, day } = parseIsoDate(value);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatMonthLabel(key: string): string {
  const { year, month } = parseIsoDate(`${key}-01`);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}

export function formatDateTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(date);
}
