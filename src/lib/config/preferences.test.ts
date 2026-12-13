import { describe, expect, it } from 'vitest';
import { THEMES, parseTheme } from '@/lib/config/preferences';

describe('parseTheme', () => {
  it('accepts each supported color theme', () => {
    for (const theme of THEMES) {
      expect(parseTheme(theme)).toBe(theme);
    }
  });

  it('falls back to the default for unsupported values', () => {
    expect(parseTheme('unknown')).toBe('light');
    expect(parseTheme(undefined)).toBe('light');
  });
});
