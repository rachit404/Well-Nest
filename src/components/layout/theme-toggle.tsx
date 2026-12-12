'use client';

import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setThemeAction } from '@/features/settings/actions';
import type { Theme } from '@/lib/config/preferences';

type ThemeToggleProps = {
  theme: Theme;
};

export function ThemeToggle({ theme }: ThemeToggleProps) {
  const [isPending, startTransition] = useTransition();
  const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark';

  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          await setThemeAction(nextTheme);
        })
      }
    >
      {nextTheme === 'dark' ? 'Dark mode' : 'Light mode'}
    </Button>
  );
}
