import { beforeEach, expect, it, vi } from 'vitest';
import { getPlaceholderStore } from '@/lib/placeholder/store';
import { pbRepository } from '@/features/pb/repositories/pb.repository';
import { POST } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/config/env', () => ({ getServerEnv: () => ({ NODE_ENV: 'test' }) }));
const session = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth/session', () => ({ getCurrentUser: session }));

const row = {
  rowId: crypto.randomUUID(), date: '2026-03-05', chequeNo: '0123', particulars: 'Test',
  drCr: 'DR', amount: 50.25, balance: -10, tds: 0.15, sourcePage: 1,
};
let accountId: string;
const batch = () => ({ batchId: crypto.randomUUID(), accountId, keepMatches: false, rows: [row] });
function submit(body: unknown, origin = 'http://localhost:3000') {
  return POST(new Request('http://localhost:3000/api/pb/review', {
    method: 'POST', headers: { host: 'localhost:3000', origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }));
}

beforeEach(async () => {
  session.mockResolvedValue({ id: 'owner' });
  const store = getPlaceholderStore();
  store.pbEntries = [];
  store.pbAccounts = [];
  const account = await pbRepository.insertAccount('owner', { accountName: 'Demo', bankName: 'Bank', accountNumber: '' });
  accountId = account.id;
});

it('rejects foreign origins, missing sessions, foreign accounts and invalid rows before writing', async () => {
  expect((await submit(batch(), 'https://example.org')).status).toBe(403);
  session.mockResolvedValueOnce(null);
  expect((await submit(batch())).status).toBe(401);
  session.mockResolvedValueOnce({ id: 'other' });
  expect((await submit(batch())).status).toBe(400);
  for (const invalid of [{ amount: -1 }, { balance: null }, { date: '2026-02-31' }, { deposits: 500 },
    { particulars: '   ' }, { particulars: 'x'.repeat(241) }, { chequeNo: '0'.repeat(41) }]) {
    expect((await submit({ ...batch(), rows: [row, { ...row, rowId: crypto.randomUUID(), ...invalid }] })).status).toBe(400);
  }
  expect(getPlaceholderStore().pbEntries).toHaveLength(0);
});

it('saves corrected rows with signed balances once even after concurrent retries', async () => {
  const payload = batch();
  payload.rows.push({ ...row, rowId: crypto.randomUUID(), drCr: 'CR', balance: 40.25 });
  const responses = await Promise.all([submit(payload), submit(payload)]);
  for (const response of responses) expect(await response.json()).toMatchObject({ failed: 0, saved: payload.rows.map(r => r.rowId) });
  expect(getPlaceholderStore().pbEntries).toMatchObject([
    { withdrawals: 50.25, deposits: 0, netAmount: 50.1, balance: -10, bankName: 'Bank', sourceFileName: null },
    { deposits: 50.25, withdrawals: 0 },
  ]);
});

it('requires an explicit decision for local and ledger matches, scoped to the account', async () => {
  const payload = batch();
  payload.rows.push({ ...row, rowId: crypto.randomUUID() });
  expect((await submit(payload)).status).toBe(409);
  expect((await submit(batch())).status).toBe(200);
  expect((await submit(batch())).status).toBe(409);
  expect((await submit({ ...batch(), keepMatches: true })).status).toBe(200);
  expect(getPlaceholderStore().pbEntries.every(entry => entry.isOverlap)).toBe(true);
  const other = await pbRepository.insertAccount('owner', { accountName: 'Other', bankName: 'Bank', accountNumber: '' });
  expect((await submit({ ...batch(), accountId: other.id })).status).toBe(200);
  expect(getPlaceholderStore().pbEntries).toHaveLength(3);
});

it('reports partial writes and retries only missing rows', async () => {
  const payload = batch();
  payload.rows.push({ ...row, rowId: crypto.randomUUID(), balance: -60.25 });
  const write = pbRepository.saveReviewed;
  const spy = vi.spyOn(pbRepository, 'saveReviewed').mockImplementationOnce(async (user, rows) => {
    await write(user, rows.slice(0, 1));
    throw new Error('Interrupted');
  });
  try {
    expect(await (await submit(payload)).json()).toMatchObject({ saved: [row.rowId], failed: 1 });
    expect(await (await submit(payload)).json()).toMatchObject({ failed: 0 });
    expect(spy.mock.lastCall![1]).toHaveLength(1);
    expect(getPlaceholderStore().pbEntries).toHaveLength(2);
  } finally {
    spy.mockRestore();
  }
});
