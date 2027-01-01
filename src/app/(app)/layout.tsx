import { ActivityProvider } from '@/components/layout/activity';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { requireUser } from '@/lib/auth/session';
import { getDisplayPreferences } from '@/lib/preferences/display';

export default async function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireUser();
  const { mode } = await getDisplayPreferences();

  return (
    <AppShell mode={mode}>
      <ActivityProvider>{children}</ActivityProvider>
    </AppShell>
  );
}
