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
    <nav aria-label="Primary" className="max-w-full py-0.5">
      <ul className="flex flex-wrap gap-1">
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
