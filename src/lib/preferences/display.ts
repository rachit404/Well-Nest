import 'server-only';
import { cookies } from 'next/headers';
import {
  MODE_COOKIE,
  parseMode,
  parseTaskView,
  parseTheme,
  TASK_VIEW_COOKIE,
  THEME_COOKIE,
} from '@/lib/config/preferences';

export async function getDisplayPreferences() {
  const store = await cookies();
  return {
    theme: parseTheme(store.get(THEME_COOKIE)?.value),
    mode: parseMode(store.get(MODE_COOKIE)?.value),
    taskView: parseTaskView(store.get(TASK_VIEW_COOKIE)?.value),
  };
}
