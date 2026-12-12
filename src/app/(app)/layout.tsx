import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { PlaceholderBanner } from '@/components/layout/placeholder-banner';
import { requireUser } from '@/lib/auth/session';
import { isPlaceholderModeActive } from '@/lib/placeholder/store';
import { getDisplayPreferences } from '@/lib/preferences/display';

export default async function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  const user = await requireUser();
  const { theme, mode } = await getDisplayPreferences();

  return (
    <AppShell username={user.username} theme={theme} mode={mode}>
      {isPlaceholderModeActive() ? <PlaceholderBanner /> : null}
      {children}
    </AppShell>
  );
}
