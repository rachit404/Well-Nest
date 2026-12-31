'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useToastContext } from '@/components/ui/toast';
import type { AppMode, Theme } from '@/lib/config/preferences';

type Preference = { key: 'mode'; value: AppMode } | { key: 'theme'; value: Theme };

export function useDisplayPreference() {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const { show } = useToastContext();

  function save(preference: Preference) {
    if (isPending) return;
    startTransition(async () => {
      try {
        const response = await fetch('/api/preferences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(preference),
          redirect: 'manual',
          signal: AbortSignal.timeout(15000),
        });
        if (response.type === 'opaqueredirect' || response.status === 401) {
          show({ id: 'preference', scope: 'global', tone: 'warning',
            message: 'Sign in again in another tab, then retry here to keep your work.' });
          return;
        }
        const data = response.ok && await response.json();
        if (!data?.ok || data.key !== preference.key || data.value !== preference.value) {
          throw new Error('Preference was not confirmed');
        }
        router.refresh();
      } catch {
        show({ id: 'preference', scope: 'global', tone: 'error',
          message: 'Could not confirm the display change. Check your connection and try again.' });
      }
    });
  }

  return { isPending, save };
}
