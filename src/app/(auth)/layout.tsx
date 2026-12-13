import type { ReactNode } from 'react';
import { ThemeSelector } from '@/components/layout/theme-selector';
import { APP_NAME } from '@/lib/config/app';
import { getDisplayPreferences } from '@/lib/preferences/display';

export default async function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  const { theme } = await getDisplayPreferences();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-4 sm:px-6">
        <span className="text-base font-semibold tracking-tight">{APP_NAME}</span>
        <ThemeSelector theme={theme} compact />
      </header>
      <main id="main-content" className="flex flex-1 items-center justify-center px-4 pb-16 pt-6 sm:px-6">
        <div className="flex w-full max-w-sm flex-col gap-8">{children}</div>
      </main>
    </div>
  );
}
