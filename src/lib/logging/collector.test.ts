import { afterEach, expect, it, vi } from 'vitest';
import { activation, collect } from './collector';
import { activityQueue } from './transport';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

function browser() {
  const fetch = vi.fn().mockResolvedValue({ status: 200 });
  const window = new EventTarget();
  const navigator = { userAgent: 'SECRET Chrome/12', language: 'en-IN', onLine: true,
    geolocation: { getCurrentPosition: vi.fn() } };
  vi.stubGlobal('navigator', navigator);
  vi.stubGlobal('location', { pathname: '/pb', search: '?SECRET' });
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('window', window);
  vi.stubGlobal('fetch', fetch);
  return { navigator, fetch, window };
}

it('coalesces navigation, suppresses denied location and strips error details', () => {
  const { navigator, fetch, window } = browser();
  const collector = collect();
  const done = vi.fn();
  expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled();
  navigator.geolocation.getCurrentPosition.mockImplementationOnce((_, fail) => fail());
  collector.locate(done);
  expect(done).toHaveBeenCalledWith(expect.stringMatching(/unavailable/));
  collector.navigate('/pb');
  collector.navigate('/settings');
  collector.navigate('/settings');
  window.dispatchEvent(Object.assign(new Event('error'), { message: 'SECRET' }));
  window.dispatchEvent(new Event('pagehide'));
  collector.stop();
  window.dispatchEvent(new Event('pagehide'));
  expect(fetch).toHaveBeenCalledTimes(1);
  const body = fetch.mock.calls[0]![1].body;
  expect(body).not.toContain('SECRET');
  expect(JSON.parse(body)).toEqual([
    expect.objectContaining({ event: 'session', browser: 'Chrome' }),
    { event: 'navigation', route: '/settings' }, { event: 'error', route: '/settings' },
  ]);
});

it('rounds on device, and ignores location callbacks after consent withdrawal', () => {
  const { navigator, fetch, window } = browser();
  const collector = collect();
  const done = vi.fn();
  collector.locate(done);
  const callback = navigator.geolocation.getCurrentPosition.mock.calls[0]![0];
  callback({ coords: { latitude: 12.823, longitude: -2.315 } });
  window.dispatchEvent(new Event('pagehide'));
  collector.stop();
  callback({ coords: { latitude: 1, longitude: 1 } });
  expect(done).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetch.mock.calls[0]![1].body)[1]).toEqual({ event: 'location', route: '/pb', lat: 13, lon: -2 });
});

it('records one keyboard activation without copying button text', () => {
  const target = { closest: (selector: string) => selector === '[data-private]' ? null :
    { getAttribute: () => 'review.save', textContent: 'SECRET' } };
  expect(activation(target as unknown as Element, 0, '/pb')).toEqual({
    event: 'activation', route: '/pb', input: 'keyboard', action: 'review.save',
  });
});

it('bounds offline buffers, retries and expiry, and clears pending data on withdrawal', async () => {
  vi.useFakeTimers();
  const { navigator, fetch } = browser();
  const queue = activityQueue();
  navigator.onLine = false;
  for (let i = 0; i < 80; i++) queue.add({ event: 'error', route: '/' });
  await queue.flush();
  expect(fetch).not.toHaveBeenCalled();
  navigator.onLine = true;
  for (let i = 0; i < 4; i++) await queue.flush();
  expect(fetch).toHaveBeenCalledTimes(3);
  fetch.mockRejectedValue(new Error('offline'));
  queue.add({ event: 'error', route: '/' });
  for (let i = 0; i < 4; i++) await queue.flush();
  expect(fetch).toHaveBeenCalledTimes(6);
  queue.add({ event: 'error', route: '/' });
  vi.advanceTimersByTime(121000);
  await queue.flush();
  queue.add({ event: 'error', route: '/' });
  queue.close();
  await queue.flush();
  expect(fetch).toHaveBeenCalledTimes(6);
});
