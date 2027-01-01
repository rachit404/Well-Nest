'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { collect } from '@/lib/logging/collector';

const Activity = createContext<{
  enabled: boolean; toggle: () => void; locate: () => void; status: string;
} | null>(null);

export function ActivityProvider({ children }: { children: ReactNode }) {
  const collector = useRef<ReturnType<typeof collect> | null>(null);
  const path = usePathname();
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(() => () => collector.current?.stop(), []);
  useEffect(() => { collector.current?.navigate(path); }, [path]);

  function toggle() {
    if (collector.current) {
      collector.current.stop();
      collector.current = null;
      setStatus('');
    } else {
      collector.current = collect();
    }
    setEnabled(Boolean(collector.current));
  }
  function locate() {
    if (!collector.current || status) return;
    setStatus('Waiting for permission…');
    collector.current.locate(setStatus);
  }
  return <Activity.Provider value={{ enabled, toggle, locate, status }}>{children}</Activity.Provider>;
}

export function ActivitySettings() {
  const state = useContext(Activity);
  if (!state) return null;
  return <div data-private="" className="space-y-3 rounded-lg border border-border bg-surface p-5">
    <label className="flex cursor-pointer items-center gap-3 font-medium">
      <input type="checkbox" className="size-4 accent-accent" checked={state.enabled} onChange={state.toggle} />
      Share activity until reload or sign-out
    </label>
    <p className="text-sm text-muted-foreground">
      Send device and browser family, language, page visits, control types and error counts to this server for diagnostics.
      Activity logs expire after 7 days. Turning this off clears unsent events. Server request logs are kept separately for 14 days.
    </p>
    {state.enabled && <div className="flex flex-wrap items-center gap-3 text-sm">
      <Button variant="secondary" onClick={state.locate} disabled={Boolean(state.status)}>Share approximate location once</Button>
      <span role="status">{state.status || 'Rounded to the nearest degree on this device.'}</span>
    </div>}
  </div>;
}
