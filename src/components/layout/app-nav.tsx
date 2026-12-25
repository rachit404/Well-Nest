'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_NAVIGATION } from '@/lib/config/navigation';
import { cx } from '@/lib/utils/cx';

const PRIMARY_NAVIGATION = APP_NAVIGATION.filter((item) => item.href !== '/settings');

function isCurrentPath(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary" className="hidden max-w-full py-0.5 lg:block">
      <ul className="flex gap-1">
        {PRIMARY_NAVIGATION.map((item) => {
          const isCurrent = isCurrentPath(pathname, item.href);
          const Icon = item.icon;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isCurrent ? 'page' : undefined}
                className={cx(
                  'flex min-h-9 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors duration-200',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  isCurrent ? 'bg-accent-soft text-accent' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MobileTabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {PRIMARY_NAVIGATION.map((item) => {
          const isCurrent = isCurrentPath(pathname, item.href);
          const Icon = item.icon;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isCurrent ? 'page' : undefined}
                className={cx(
                  'flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium',
                  'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
                  isCurrent ? 'text-accent' : 'text-muted-foreground',
                )}
              >
                <span
                  className={cx(
                    'flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                    isCurrent && 'bg-accent-soft',
                  )}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                </span>
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
