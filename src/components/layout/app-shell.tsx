import type { ReactNode } from 'react';
import { MobileTabBar } from '@/components/layout/app-nav';
import { ModeSwitcher } from '@/components/layout/mode-switcher';
import { SiteHeader } from '@/components/layout/site-header';
import type { AppMode } from '@/lib/config/preferences';

type AppShellProps = {
  children: ReactNode;
  mode: AppMode;
};

export function AppShell({ children, mode }: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-foreground"
      >
        Skip to content
      </a>
      <SiteHeader controls={<ModeSwitcher mode={mode} />} />
      <main id="main-content" tabIndex={-1} className="w-full flex-1 px-4 py-6 pb-24 sm:px-5 lg:px-8 lg:pb-6">
        {children}
      </main>
      <MobileTabBar />
    </div>
  );
}
