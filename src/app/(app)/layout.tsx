import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { PlaceholderBanner } from '@/components/layout/placeholder-banner';
import { requireUser } from '@/lib/auth/session';
import { isPlaceholderModeActive } from '@/lib/placeholder/store';
import { getDisplayPreferences } from '@/lib/preferences/display';

export default async function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireUser();
  const { mode } = await getDisplayPreferences();

  return (
    <AppShell mode={mode}>
      {isPlaceholderModeActive() ? <PlaceholderBanner /> : null}
      {children}
    </AppShell>
  );
}
