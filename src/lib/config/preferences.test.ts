import { describe, expect, it } from 'vitest';
import { TASK_VIEWS, THEMES, parseTaskView, parseTheme } from '@/lib/config/preferences';

describe('parseTheme', () => {
  it('maps retired cookies to dark alternatives without offering retired themes', () => {
    expect(parseTheme('midnight')).toBe('ion');
    expect(parseTheme('forest')).toBe('aurora');
    expect(THEMES).not.toContain('midnight');
    expect(THEMES).not.toContain('forest');
  });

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

describe('parseTaskView', () => {
  it('accepts supported task layout values', () => {
    for (const view of TASK_VIEWS) {
      expect(parseTaskView(view)).toBe(view);
    }
  });

  it('returns null for unsupported or missing values so mode defaults apply', () => {
    expect(parseTaskView('grid')).toBeNull();
    expect(parseTaskView(undefined)).toBeNull();
  });
});
