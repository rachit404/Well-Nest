export const THEME_COOKIE = 'wellnest-theme';
export const MODE_COOKIE = 'wellnest-mode';
export const TASK_VIEW_COOKIE = 'wellnest-task-view';
export const PREFERENCE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export const THEMES = [
  'light', 'dark', 'parchment', 'slate', 'carbon', 'regal', 'pulse', 'ion', 'bloom', 'flare', 'aurora',
] as const;
export const APP_MODES = ['standard', 'advanced'] as const;
export const TASK_VIEWS = ['cards', 'list'] as const;

export type Theme = (typeof THEMES)[number];
export type AppMode = (typeof APP_MODES)[number];
export type TaskView = (typeof TASK_VIEWS)[number];

export const DEFAULT_THEME: Theme = 'light';
export const DEFAULT_MODE: AppMode = 'standard';
export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export const TIMEZONE_OPTIONS = [
  'Asia/Kolkata',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
] as const;

export function parseTheme(value: string | undefined): Theme {
  // Keep existing dark-theme users on a similar palette when reading older cookies.
  if (value === 'midnight') return 'ion';
  if (value === 'forest') return 'aurora';
  return THEMES.find((theme) => theme === value) ?? DEFAULT_THEME;
}

export function parseMode(value: string | undefined): AppMode {
  return APP_MODES.find((mode) => mode === value) ?? DEFAULT_MODE;
}

export function parseTaskView(value: string | undefined): TaskView | null {
  return TASK_VIEWS.find((view) => view === value) ?? null;
}
