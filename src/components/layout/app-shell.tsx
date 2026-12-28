import { LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { MobileTabBar } from '@/components/layout/app-nav';
import { ModeSwitcher } from '@/components/layout/mode-switcher';
import { SiteHeader } from '@/components/layout/site-header';
import { logoutAction } from '@/features/auth/actions';
import type { AppMode } from '@/lib/config/preferences';

type AppShellProps = {
  children: ReactNode;
  mode: AppMode;
};

export function AppShell({ children, mode }: AppShellProps) {
  const signOut = (
    <form action={logoutAction}>
      <button
        type="submit"
        aria-label="Sign out"
        title="Sign out"
        className="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-danger-soft hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <LogOut aria-hidden="true" className="size-4" />
      </button>
    </form>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-foreground"
      >
        Skip to content
      </a>
      <SiteHeader controls={<ModeSwitcher mode={mode} />} signOut={signOut} />
      <main id="main-content" tabIndex={-1} className="w-full flex-1 px-4 py-6 pb-24 sm:px-5 lg:px-8 lg:pb-6">
        {children}
      </main>
      <MobileTabBar />
    </div>
  );
}
