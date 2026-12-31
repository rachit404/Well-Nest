'use client';

import { Check } from 'lucide-react';
import { useDisplayPreference } from '@/features/settings/use-display-preference';
import { THEMES, type Theme } from '@/lib/config/preferences';
import { cx } from '@/lib/utils/cx';
import { SelectInput } from '@/components/ui/form-controls';

type ThemeSelectorProps = {
  theme: Theme;
  compact?: boolean;
};

const labels: Record<Theme, [name: string, description: string]> = {
  light: ['Daylight', 'Warm, airy neutrals'],
  dark: ['J.A.R.V.I.S.', 'Graphite and electric blue'],
  parchment: ['Parchment', 'Warm paper and rust'],
  slate: ['Slate', 'Cool grey and indigo'],
  carbon: ['Carbon', 'Monochrome black and white'],
  regal: ['Regal', 'Sapphire, scarlet and gold'],
  pulse: ['Pulse', 'Black, neon lime and purple'],
  ion: ['Ion', 'Ink blue, cyan and hot pink'],
  bloom: ['Bloom', 'Black plum, fuchsia and peach'],
  flare: ['Flare', 'Charcoal, tangerine and ice blue'],
  aurora: ['Aurora', 'Deep teal, mint and periwinkle'],
};

const THEME_OPTIONS = THEMES.map(value => ({
  value, label: labels[value][0], description: labels[value][1],
}));

export function ThemeSelector({ theme, compact = false }: ThemeSelectorProps) {
  const { isPending, save } = useDisplayPreference();
  const chooseTheme = (nextTheme: Theme) => {
    if (nextTheme === theme) return;
    save({ key: 'theme', value: nextTheme });
  };

  if (compact) {
    return (
      <label className="flex items-center">
        <span className="sr-only">Color theme</span>
        <SelectInput
          value={theme}
          disabled={isPending}
          onChange={(event) => {
            const nextTheme = THEMES.find((option) => option === event.currentTarget.value);
            if (nextTheme) chooseTheme(nextTheme);
          }}
          className="max-w-40"
        >
          {THEME_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectInput>
      </label>
    );
  }

  return (
    <fieldset className="grid min-w-0 gap-2 border-0 p-0 sm:grid-cols-2 xl:grid-cols-3">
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
              <span aria-hidden="true" className={`${option.value} theme-swatch flex size-9 shrink-0 items-center justify-center rounded-full`}>
                <span className="size-4 rounded-full bg-accent" />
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
