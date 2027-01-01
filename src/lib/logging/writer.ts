import 'server-only';
import { appendFile, lstat, mkdir, readdir, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { batch, operation, type Activity, type Operation } from './events';

const mb = 1024 * 1024;
const sources = ['client','server'] as const;
type Input = { source: 'client'; events: Activity[] } | { source: 'server'; events: Operation[] };

async function size(path: string) {
  try {
    const info = await lstat(path);
    if (!info.isFile() || info.nlink !== 1) throw new Error('Invalid log file');
    return info.size;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return 0;
    throw error;
  }
}

async function directory(path: string) {
  await mkdir(path, { recursive: true, mode: 0o700 });
  if (!(await lstat(path)).isDirectory()) throw new Error('Invalid log folder');
}

export function createWriter(root: string, cap = 200 * mb, limit = 10 * mb) {
  // Reserve room for both active streams even with a small custom cap.
  limit = Math.min(limit, Math.floor(cap / 2));
  let tail = Promise.resolve();
  let pending = 0;
  let warned = false;
  let remaining = 0;
  let lastDay = '';

  function degraded() {
    if (!warned) console.warn('[WellNest] Logging degraded. Check storage, permissions and queue capacity.');
    warned = true;
    return false;
  }

  // Runtime logs must stay outside the deployment file trace.
  async function prune(day: string, needed: number) {
    const files = [];
    let used = 0;
    for (const source of sources) {
      const base = join(/* turbopackIgnore: true */ root, source);
      await directory(base);
      for (const dir of await readdir(/* turbopackIgnore: true */ base, { withFileTypes: true })) {
        if (!dir.isDirectory() || !/^\d{4}-\d{2}-\d{2}$/.test(dir.name)) continue;
        const folder = join(/* turbopackIgnore: true */ base, dir.name);
        for (const name of await readdir(/* turbopackIgnore: true */ folder)) {
          if (!/^events(?:-\d{13}-[a-f0-9-]{36})?\.jsonl$/.test(name)) continue;
          const path = join(/* turbopackIgnore: true */ folder, name);
          const bytes = await size(path);
          if ((Date.parse(day) - Date.parse(dir.name)) / 86400000 >= (source === 'client' ? 7 : 14)) {
            await unlink(path);
          } else {
            used += bytes;
            if (dir.name !== day || name !== 'events.jsonl') files.push({ path, bytes, order: dir.name + name });
          }
        }
      }
    }
    for (const file of files.sort((a,b) => a.order.localeCompare(b.order))) {
      if (used + needed <= cap) break;
      await unlink(file.path);
      used -= file.bytes;
    }
    remaining = cap - used;
    lastDay = day;
  }

  async function write(input: Input, requestId: string, time: Date) {
    const events = input.source === 'client' ? batch.parse(input.events) : z.array(operation).parse(input.events);
    const timestamp = time.toISOString();
    const day = timestamp.slice(0,10);
    const body = events.map(event => {
      const level = event.event === 'warning' ? 'warn' : 'status' in event ? event.status >= 500 ? 'error' : event.status >= 400 ? 'warn' : 'info'
        : event.event === 'error' || event.event === 'rejection' ? 'error' : 'info';
      return JSON.stringify({ version: 1, timestamp, id: randomUUID(), requestId: z.uuid().parse(requestId),
        source: input.source, level, ...event }) + '\n';
    }).join('');
    const bytes = Buffer.byteLength(body);
    if (bytes > limit || bytes > cap) return degraded();
    await directory(root);
    if (day !== lastDay) await prune(day, bytes);
    const folder = join(/* turbopackIgnore: true */ root, input.source, day);
    await directory(folder);
    const path = join(/* turbopackIgnore: true */ folder, 'events.jsonl');
    if (await size(path) + bytes > limit) {
      await rename(path, join(/* turbopackIgnore: true */ folder, 'events-' + time.getTime() + '-' + randomUUID() + '.jsonl'));
    }
    if (remaining < bytes) await prune(day, bytes);
    if (remaining < bytes) return degraded();
    remaining -= bytes;
    await appendFile(path, body, { mode: 0o600 });
    return true;
  }

  return (input: Input, requestId: string) => {
    if (pending >= 256) return Promise.resolve(degraded());
    pending++;
    const time = new Date();
    const job = tail.then(() => write(input, requestId, time)).catch(degraded);
    tail = job.then(() => { pending--; });
    return job;
  };
}

// Share the queue across route bundles and development reloads in this process.
const state = globalThis as typeof globalThis & { wellNestWriter?: ReturnType<typeof createWriter> };
const maxMB = Number(process.env.LOG_MAX_MB);
export const writeEvents = state.wellNestWriter ??= createWriter(join(process.cwd(), 'logs'),
  Number.isFinite(maxMB) && maxMB > 0 ? maxMB * mb : undefined);
