import Link from 'next/link';
import type { ReactNode } from 'react';
import { AppNav } from '@/components/layout/app-nav';
import { ModeSwitcher } from '@/components/layout/mode-switcher';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Button } from '@/components/ui/button';
import { logoutAction } from '@/features/auth/actions';
import { APP_NAME } from '@/lib/config/app';
import type { AppMode, Theme } from '@/lib/config/preferences';

type AppShellProps = {
  children: ReactNode;
  username: string;
  theme: Theme;
  mode: AppMode;
};

export function AppShell({ children, username, theme, mode }: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-foreground"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/"
              className="rounded-md text-base font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {APP_NAME}
            </Link>
            <div className="flex items-center gap-2">
              <span className="hidden text-sm text-muted-foreground md:inline">{username}</span>
              <ThemeToggle theme={theme} />
              <form action={logoutAction}>
                <Button type="submit" variant="ghost" size="sm">
                  Sign out
                </Button>
              </form>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <AppNav />
            <ModeSwitcher mode={mode} />
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        {children}
      </main>
    </div>
  );
}
