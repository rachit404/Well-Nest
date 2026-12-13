'use client';

import { Check } from 'lucide-react';
import { useTransition } from 'react';
import { setThemeAction } from '@/features/settings/actions';
import { THEMES, type Theme } from '@/lib/config/preferences';
import { cx } from '@/lib/utils/cx';

type ThemeSelectorProps = {
  theme: Theme;
  compact?: boolean;
};

const THEME_OPTIONS: readonly {
  value: Theme;
  label: string;
  description: string;
  swatch: string;
  accent: string;
}[] = [
  {
    value: 'light',
    label: 'Daylight',
    description: 'Warm, airy neutrals',
    swatch: 'bg-[#e7e9de]',
    accent: 'bg-[#1f6f5c]',
  },
  {
    value: 'dark',
    label: 'J.A.R.V.I.S.',
    description: 'Graphite and electric blue',
    swatch: 'bg-[#182433]',
    accent: 'bg-[#59b8ff]',
  },
  {
    value: 'midnight',
    label: 'Midnight',
    description: 'Deep navy and cyan',
    swatch: 'bg-[#101d36]',
    accent: 'bg-[#46d9ef]',
  },
  {
    value: 'aurora',
    label: 'Aurora',
    description: 'Dark plum and lavender',
    swatch: 'bg-[#281f37]',
    accent: 'bg-[#c7a6ff]',
  },
];

export function ThemeSelector({ theme, compact = false }: ThemeSelectorProps) {
  const [isPending, startTransition] = useTransition();
  const chooseTheme = (nextTheme: Theme) => {
    if (nextTheme === theme) return;
    startTransition(async () => {
      await setThemeAction(nextTheme);
    });
  };

  if (compact) {
    return (
      <label className="flex items-center">
        <span className="sr-only">Color theme</span>
        <select
          value={theme}
          disabled={isPending}
          onChange={(event) => {
            const nextTheme = THEMES.find((option) => option === event.currentTarget.value);
            if (nextTheme) chooseTheme(nextTheme);
          }}
          className="h-9 max-w-40 rounded-md border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {THEME_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <fieldset className="grid min-w-0 gap-2 border-0 p-0 sm:grid-cols-2 xl:grid-cols-4">
      <legend className="sr-only">Color theme</legend>
      {THEME_OPTIONS.map((option) => {
        const isSelected = option.value === theme;

        return (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name="color-theme"
              value={option.value}
              checked={isSelected}
              disabled={isPending}
              onChange={() => chooseTheme(option.value)}
              className="peer sr-only"
            />
            <span
              className={cx(
                'flex min-h-16 w-full items-center gap-3 rounded-lg border p-3 transition-colors',
                'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
                'peer-disabled:cursor-not-allowed peer-disabled:opacity-60',
                isSelected ? 'border-accent bg-accent-soft' : 'border-border bg-surface hover:bg-muted',
              )}
            >
              <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-full ${option.swatch}`}>
                <span className={`size-4 rounded-full ${option.accent}`} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{option.label}</span>
                <span className="block text-xs text-muted-foreground">{option.description}</span>
              </span>
              {isSelected ? <Check aria-hidden="true" className="size-4 shrink-0 text-accent" /> : null}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
