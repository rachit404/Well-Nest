import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createWriter } from './writer';

vi.unmock('@/lib/logging/writer');
let root: string;
beforeEach(async () => { root = await mkdtemp(join(tmpdir(), 'wellnest-')); });
afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true });
});
const client = { source: 'client', events: [{ event: 'navigation', route: '/pb' }] } as const;
const send = (writer: ReturnType<typeof createWriter>) => writer({ ...client, events: [...client.events] }, crypto.randomUUID());

it('serializes, rotates by UTC and size, and expires only managed files', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T23:59:59Z'));
  const writer = createWriter(root, 5000, 380);
  expect(await Promise.all([send(writer), send(writer)])).toEqual([true,true]);
  const dir = join(root,'client','2026-01-01');
  expect(await readdir(dir)).toHaveLength(2);
  await writeFile(join(dir,'keep.txt'), 'untouched');
  vi.setSystemTime(new Date('2026-01-02T00:00:00Z'));
  await send(writer);
  const path = join(root,'client','2026-01-02','events.jsonl');
  expect(JSON.parse(await readFile(path,'utf8'))).toMatchObject({ version: 1, source: 'client', route: '/pb' });
  vi.setSystemTime(new Date('2026-01-08T00:00:00Z'));
  await send(writer);
  expect(await readdir(dir)).toEqual(['keep.txt']);
  expect(await readFile(path,'utf8')).toContain('navigation');
});

it('validates again on disk and warns only once without exposing errors', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const writer = createWriter(root);
  const invalid = { ...client.events[0], filename: 'SECRET' };
  expect(await writer({ source: 'client', events: [invalid] }, crypto.randomUUID())).toBe(false);
  expect(await readdir(root)).toEqual([]);
  await writeFile(join(root, 'server'), 'SECRET');
  expect(await send(writer)).toBe(false);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(warn.mock.calls)).not.toContain('SECRET');
});

it('keeps the two streams separate and drops the oldest rotation under a shared cap', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-02-15T00:00:00Z'));
  const writer = createWriter(root, 700, 350);
  expect(await send(writer)).toBe(true);
  expect(await send(writer)).toBe(true);
  const requestId = crypto.randomUUID();
  expect(await writer({ source: 'server', events: [{
    event: 'api', route: '/api/logs', method: 'POST', outcome: 'success', status: 200, durationMs: 2,
  }] }, requestId)).toBe(true);
  expect(await readdir(join(root, 'client', '2026-02-15'))).toEqual(['events.jsonl']);
  const text = await readFile(join(root, 'server', '2026-02-15', 'events.jsonl'), 'utf8');
  expect(JSON.parse(text)).toMatchObject({ requestId, source: 'server', event: 'api', level: 'info' });
  expect(text).not.toContain('navigation');
});
