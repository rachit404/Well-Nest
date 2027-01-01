'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { cx } from '@/lib/utils/cx';

export type ToastTone = 'error' | 'warning' | 'success' | 'info';
export type ToastScope = 'global' | 'pb';

type ToastItem = {
  id: string;
  message: ReactNode;
  tone: ToastTone;
  scope: ToastScope;
};

type ToastContextValue = {
  items: ToastItem[];
  show: (item: ToastItem) => void;
  dismiss: (id: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);
const durationMs = 5_000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const show = useCallback((item: ToastItem) => {
    const existingTimer = timers.current.get(item.id);
    if (existingTimer) clearTimeout(existingTimer);
    setItems((current) => [...current.filter((currentItem) => currentItem.id !== item.id), item]);
    timers.current.set(item.id, setTimeout(() => {
      timers.current.delete(item.id);
      setItems((current) => current.filter((currentItem) => currentItem.id !== item.id));
    }, durationMs));
  }, []);

  useEffect(() => () => {
    timers.current.forEach((timer) => clearTimeout(timer));
    timers.current.clear();
  }, []);

  return (
    <ToastContext.Provider value={{ items, show, dismiss }}>
      {children}
      <ToastViewport scope="global" />
    </ToastContext.Provider>
  );
}

export function useToastContext(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('Toast notifications must be used within ToastProvider.');
  return context;
}

export function ToastViewport({ scope, inline = false }: { scope: ToastScope; inline?: boolean }) {
  const { items, dismiss } = useToastContext();
  const visibleItems = items.filter((item) => item.scope === scope);
  if (visibleItems.length === 0) return null;

  return (
    <div
      aria-label={scope === 'pb' ? 'PB notifications' : 'Notifications'}
      className={cx(
        'pointer-events-none flex flex-col gap-2',
        !inline && 'fixed z-[100] w-[min(26rem,calc(100vw-2rem))]',
        !inline && (scope === 'pb' ? 'right-4 bottom-4' : 'top-4 right-4'),
      )}
    >
      {visibleItems.map((item) => {
        const Icon = item.tone === 'error'
          ? AlertCircle
          : item.tone === 'warning'
            ? TriangleAlert
            : item.tone === 'success'
              ? CheckCircle2
              : Info;
        const styles = item.tone === 'error'
          ? 'border-danger/40 bg-surface text-danger'
          : item.tone === 'warning'
            ? 'border-warning/40 bg-surface text-warning'
            : item.tone === 'success'
              ? 'border-success/40 bg-surface text-success'
              : 'border-info/40 bg-surface text-info';

        return (
          <div
            key={item.id}
            role={item.tone === 'error' || item.tone === 'warning' ? 'alert' : 'status'}
            className={cx(
              'pointer-events-auto flex items-start gap-3 rounded-xl border px-3.5 py-3 text-sm shadow-lg',
              styles,
            )}
          >
            <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 flex-1 text-foreground">{item.message}</div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismiss(item.id)}
              className="cursor-pointer rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
