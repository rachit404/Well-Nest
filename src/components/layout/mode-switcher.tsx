'use client';

import { useTransition } from 'react';
import { setModeAction } from '@/features/settings/actions';
import { APP_MODES, type AppMode } from '@/lib/config/preferences';
import { cx } from '@/lib/utils/cx';

const MODE_LABELS: Record<AppMode, string> = {
  standard: 'Standard',
  advanced: 'Advanced',
};

type ModeSwitcherProps = {
  mode: AppMode;
};

export function ModeSwitcher({ mode }: ModeSwitcherProps) {
  const [isPending, startTransition] = useTransition();

  return (
    <div role="radiogroup" aria-label="Display mode" className="inline-flex self-start rounded-md border border-border p-0.5">
      {APP_MODES.map((option) => {
        const isChecked = option === mode;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={isChecked}
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                await setModeAction(option);
              })
            }
            className={cx(
              'rounded px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              isChecked ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {MODE_LABELS[option]}
          </button>
        );
      })}
    </div>
  );
}
