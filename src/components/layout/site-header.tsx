'use client';

import Link from 'next/link';
import { Leaf, Settings } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AppNav } from '@/components/layout/app-nav';
import { SignOutButton } from '@/components/layout/sign-out-button';
import { APP_NAME } from '@/lib/config/app';
import { cx } from '@/lib/utils/cx';

const HIDE_AFTER_PX = 96;
const MIN_SCROLL_DELTA_PX = 6;

type SiteHeaderProps = {
  controls: ReactNode;
};

export function SiteHeader({ controls }: SiteHeaderProps) {
  const [isHidden, setIsHidden] = useState(false);
  const pathname = usePathname();
  const isSettingsCurrent = pathname === '/settings' || pathname.startsWith('/settings/');

  useEffect(() => {
    let lastScrollY = window.scrollY;
    let frame = 0;

    const updateVisibility = () => {
      frame = 0;
      const scrollY = window.scrollY;
      const delta = scrollY - lastScrollY;
      if (Math.abs(delta) < MIN_SCROLL_DELTA_PX) return;

      setIsHidden(delta > 0 && scrollY > HIDE_AFTER_PX);
      lastScrollY = scrollY;
    };

    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(updateVisibility);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header
      onFocus={() => setIsHidden(false)}
      className={cx(
        'sticky top-0 z-40 w-full border-b border-border/70 bg-background/65 backdrop-blur-xl backdrop-saturate-150',
        'transition-transform duration-300 ease-out motion-reduce:transition-none',
        isHidden && 'lg:-translate-y-full',
      )}
    >
      <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:px-5 lg:flex-nowrap lg:gap-x-5 lg:px-8">
        <Link
          href="/"
          className="order-1 flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <Leaf aria-hidden="true" className="size-4" />
          </span>
          <span className="text-base font-semibold tracking-tight">{APP_NAME}</span>
        </Link>
        <div className="order-3 hidden min-w-0 lg:order-2 lg:flex lg:w-auto lg:flex-1 lg:justify-center">
          <AppNav />
        </div>
        <div className="order-2 ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 lg:order-3">
          {controls}
          <Link
            href="/settings"
            aria-label="Settings"
            aria-current={isSettingsCurrent ? 'page' : undefined}
            title="Settings"
            className={cx(
              'flex size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-200',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              isSettingsCurrent
                ? 'bg-accent-soft text-accent'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Settings aria-hidden="true" className="size-4" />
          </Link>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
