import { action, page, type Activity } from './events';
import { activityQueue } from './transport';

export function session(route: Activity['route'], ua: string, language: string): Activity {
  const locale = language.match(/^[a-z]{2,3}(?:-[A-Z]{2})?\b/)?.[0] ?? 'und';
  return { event: 'session', route, locale,
    device: /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? 'tablet' : /Mobile/i.test(ua) ? 'mobile' : 'desktop',
    os: /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows'
      : /Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Other',
    browser: /Edg\//.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome'
      : /Safari/.test(ua) ? 'Safari' : 'Other',
  };
}

export function activation(target: Element, detail: number, route: Activity['route']): Activity | undefined {
  if (target.closest('[data-private]')) return;
  const el = target.closest('button,a[href],summary,[role="button"],[data-activity],input[type=checkbox],input[type=submit]');
  if (!el) return;
  const tag = action.safeParse(el.getAttribute('data-activity'));
  const kind = tag.success ? tag.data : el.matches('a') ? 'link' : el.matches('summary') ? 'menu'
    : el.matches('[type=checkbox]') ? 'toggle' : el.matches('[type=submit]') ? 'submit' : 'button';
  return { event: 'activation', route, action: kind, input: detail === 0 ? 'keyboard' : 'pointer' };
}

export function collect() {
  const { add, flush, close } = activityQueue();
  const listeners = new AbortController();
  const { signal } = listeners;
  let route: Activity['route'] = page.safeParse(location.pathname).data ?? 'other';
  add(session(route, navigator.userAgent, navigator.language));
  document.addEventListener('click', event => {
    if (!event.isTrusted || !(event.target instanceof Element) || event.target.matches('input[type=file]')) return;
    const data = activation(event.target, event.detail, route);
    if (data) add(data);
  }, { capture: true, signal });
  window.addEventListener('error', () => add({ event: 'error', route }), { signal });
  window.addEventListener('unhandledrejection', () => add({ event: 'rejection', route }), { signal });
  window.addEventListener('pagehide', flush, { signal });
  window.addEventListener('online', flush, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) void flush(); }, { signal });
  const timer = setInterval(flush, 5000);
  return {
    navigate(path: string) {
      const next = page.safeParse(path).data ?? 'other';
      if (route === next) return;
      route = next;
      add({ event: 'navigation', route });
    },
    locate(done: (status: string) => void) {
      const failed = () => { if (!signal.aborted) done('Location unavailable. No location recorded.'); };
      if (!navigator.geolocation) return failed();
      try {
        navigator.geolocation.getCurrentPosition(({ coords }) => {
          if (signal.aborted) return;
          add({ event: 'location', route, lat: Math.round(coords.latitude), lon: Math.round(coords.longitude) });
          done('Approximate location queued once.');
        }, failed, { enableHighAccuracy: false, timeout: 10000 });
      } catch { failed(); }
    },
    stop() { listeners.abort(); clearInterval(timer); close(); },
  };
}
