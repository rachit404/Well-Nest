import 'server-only';
import { createHash } from 'node:crypto';
import { DomainError } from '@/lib/errors/domain-error';
import { postingKey } from '../lib/pb-checks';
import { pbRepository } from '../repositories/pb.repository';
import { reviewBatchSchema } from '../schemas/pb.schema';
import type { PbEntryInput, PbEntryRecord } from '../types/pb.types';
import { makeDuplicateKey, refreshPbOverlaps } from './pb.service';

export async function saveReview(userId: string, input: unknown) {
  const parsed = reviewBatchSchema.safeParse(input);
  if (!parsed.success) {
    const index = parsed.error.issues[0]?.path[1];
    throw new DomainError(typeof index === 'number'
      ? `Check the date, description, reference and amounts in included row ${index + 1}.`
      : 'Choose an account and include between 1 and 10,000 valid transactions.');
  }
  const { batchId, accountId, keepMatches, rows } = parsed.data;
  if (new Set(rows.map(row => row.rowId)).size !== rows.length) throw new DomainError('Repeated row ID.');
  const account = (await pbRepository.listActiveAccounts(userId)).find(item => item.id === accountId);
  if (!account) throw new DomainError('Choose an active account you own.');

  const batch = rows.map(({ rowId, ...row }) => {
    const id = createHash('sha256').update(JSON.stringify([userId, batchId, rowId])).digest('hex').slice(0, 24);
    const data: PbEntryInput = {
      ...row, accountId, bankName: account.bankName, sourceFileName: null,
      withdrawals: row.drCr === 'DR' ? row.amount : 0,
      deposits: row.drCr === 'CR' ? row.amount : 0,
      netAmount: Math.max(0, Math.round(row.amount * 100) - Math.round(row.tds * 100)) / 100,
    };
    return { id, rowId, data, duplicateKey: makeDuplicateKey(data) };
  });
  const ledger = () => pbRepository.listEntries(userId, { accountId });
  const existing = await ledger();
  const byId = new Map(existing.map(entry => [entry.id, entry]));
  const same = (entry: PbEntryRecord, data: PbEntryInput) =>
    Object.keys(data).every(key => entry[key as keyof PbEntryInput] === data[key as keyof PbEntryInput]);
  const pending = batch.filter(({ id, data }) => {
    const prior = byId.get(id);
    if (prior && !same(prior, data)) throw new DomainError('An earlier save has different values. Check the saved entries before retrying.');
    return !prior;
  });
  const seen = new Set(existing.map(postingKey));
  for (const { data } of pending) {
    const key = postingKey(data);
    if (!keepMatches && seen.has(key)) {
      return { conflict: true as const };
    }
    seen.add(key);
  }

  // A standalone database can accept part of an unordered write. Confirm exact rows
  // even after a lost acknowledgement so the browser can retain only pending work.
  try {
    await pbRepository.saveReviewed(userId, pending);
  } catch {
    // The read below is authoritative. If that also fails, retry with the same IDs.
  }
  const confirmed = new Map((await ledger()).map(entry => [entry.id, entry]));
  const saved = batch.flatMap(({ id, rowId, data }) => {
    const entry = confirmed.get(id);
    return entry && same(entry, data) ? [rowId] : [];
  });
  if (saved.length) await refreshPbOverlaps(userId);
  return { conflict: false as const, saved, failed: rows.length - saved.length };
}
