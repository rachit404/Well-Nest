import type { PbEntryRecord } from '@/features/pb/types/pb.types';

export type PbChartEntry = Pick<PbEntryRecord, 'date' | 'deposits' | 'withdrawals' | 'balance'> & { isOverlap?: boolean };

export type PbChartInterval = 'day' | 'week' | 'month' | 'year';
export type PbChartRange = '7d' | '30d' | '12m' | '5y' | 'all';

export type PbChartPoint = {
  key: string;
  label: string;
  startDate: string;
  endDate: string;
  deposits: number;
  withdrawals: number;
  balance: number;
};

export type PbChartLineSegment = {
  key: string;
  positive: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export function splitPbChartLineSegments(
  points: Array<{ x: number; y: number; net: number }>,
): PbChartLineSegment[] {
  const segments: PbChartLineSegment[] = [];

  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    if (!from || !to) continue;

    if (from.net * to.net < 0) {
      const ratio = Math.abs(from.net) / (Math.abs(from.net) + Math.abs(to.net));
      const crossX = from.x + (to.x - from.x) * ratio;
      const crossY = from.y + (to.y - from.y) * ratio;
      segments.push({
        key: `${index}-from`,
        positive: from.net > 0,
        x1: from.x,
        y1: from.y,
        x2: crossX,
        y2: crossY,
      });
      segments.push({
        key: `${index}-to`,
        positive: to.net > 0,
        x1: crossX,
        y1: crossY,
        x2: to.x,
        y2: to.y,
      });
    } else {
      const net = from.net === 0 ? to.net : from.net;
      segments.push({
        key: String(index),
        positive: net >= 0,
        x1: from.x,
        y1: from.y,
        x2: to.x,
        y2: to.y,
      });
    }
  }

  return segments;
}

function dateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateLabel(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(date);
}

function intervalStart(value: string, interval: PbChartInterval): Date {
  const date = new Date(`${value}T00:00:00`);
  if (interval === 'week') {
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  } else if (interval === 'month') {
    date.setDate(1);
  } else if (interval === 'year') {
    date.setMonth(0, 1);
  }
  return date;
}

function intervalEnd(start: Date, interval: PbChartInterval): string {
  const end = new Date(start);
  if (interval === 'week') end.setDate(end.getDate() + 6);
  if (interval === 'month') end.setMonth(end.getMonth() + 1, 0);
  if (interval === 'year') end.setMonth(11, 31);
  return dateString(end);
}

export function filterPbChartEntries(entries: PbChartEntry[], range: PbChartRange): PbChartEntry[] {
  if (range === 'all' || entries.length === 0) return entries;

  const latestDate = entries.reduce((latest, entry) => (entry.date > latest ? entry.date : latest), entries[0]?.date ?? '');
  const cutoff = new Date(`${latestDate}T00:00:00`);
  if (range === '7d') cutoff.setDate(cutoff.getDate() - 6);
  if (range === '30d') cutoff.setDate(cutoff.getDate() - 29);
  if (range === '12m') {
    cutoff.setDate(1);
    cutoff.setMonth(cutoff.getMonth() - 11);
  }
  if (range === '5y') {
    cutoff.setMonth(0, 1);
    cutoff.setFullYear(cutoff.getFullYear() - 4);
  }
  const cutoffDate = dateString(cutoff);

  return entries.filter((entry) => entry.date >= cutoffDate);
}

export function aggregatePbChartEntries(
  entries: PbChartEntry[],
  interval: PbChartInterval,
): PbChartPoint[] {
  const groups = new Map<string, PbChartPoint>();

  for (const entry of [...entries].sort((a, b) => a.date.localeCompare(b.date))) {
    const start = intervalStart(entry.date, interval);
    const key = dateString(start);
    const existing = groups.get(key);
    if (existing) {
      existing.deposits += entry.deposits;
      existing.withdrawals += entry.withdrawals;
      existing.balance = entry.balance;
      continue;
    }

    const endDate = intervalEnd(start, interval);
    const label = interval === 'year'
      ? key.slice(0, 4)
      : interval === 'month'
        ? new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' }).format(start)
        : interval === 'week'
          ? `Week of ${dateLabel(key)}`
          : dateLabel(key);

    groups.set(key, {
      key,
      label,
      startDate: key,
      endDate,
      deposits: entry.deposits,
      withdrawals: entry.withdrawals,
      balance: entry.balance,
    });
  }

  return [...groups.values()];
}
