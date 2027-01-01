import { activity, type Activity } from './events';

export function activityQueue() {
  type Item = { data: Activity; time: number; attempts: number };
  let queue: Item[] = [];
  let flight: AbortController | undefined;
  let closed = false;
  function add(input: Activity) {
    if (closed) return;
    const result = activity.safeParse(input);
    if (!result.success) return;
    queue.push({ data: result.data, time: Date.now(), attempts: 0 });
    if (queue.length > 60) queue.shift();
  }
  async function flush() {
    if (closed || flight) return;
    queue = queue.filter(item => Date.now() - item.time < 120000);
    if (!queue.length || !navigator.onLine) return;
    const items = queue.splice(0,20);
    flight = new AbortController();
    const timeout = setTimeout(() => flight?.abort(), 10000);
    try {
      const response = await fetch('/api/logs', {
        method: 'POST', credentials: 'same-origin', mode: 'same-origin', redirect: 'manual',
        headers: { 'Content-Type': 'application/json' }, keepalive: true,
        signal: flight.signal, body: JSON.stringify(items.map(item => item.data)),
      });
      if (response.status < 500 && response.status !== 429) return;
    } catch {
      // Drop after two retries. Never report transport errors through this queue.
    } finally {
      clearTimeout(timeout);
      flight = undefined;
    }
    if (!closed) queue = [...items.filter(item => ++item.attempts <= 2), ...queue].slice(-60);
  }
  function close() {
    closed = true;
    queue = [];
    flight?.abort();
  }
  return { add, flush, close };
}
