'use client';

import Link from 'next/link';
import { Leaf } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { AppNav } from '@/components/layout/app-nav';
import { APP_NAME } from '@/lib/config/app';
import { cx } from '@/lib/utils/cx';

const HIDE_AFTER_PX = 96;
const MIN_SCROLL_DELTA_PX = 6;

type SiteHeaderProps = {
  controls: ReactNode;
  signOut: ReactNode;
};

export function SiteHeader({ controls, signOut }: SiteHeaderProps) {
  const [isHidden, setIsHidden] = useState(false);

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
        isHidden && '-translate-y-full',
      )}
    >
      <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6 lg:flex-nowrap lg:px-10">
        <Link
          href="/"
          className="order-1 flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <Leaf aria-hidden="true" className="size-4" />
          </span>
          <span className="text-base font-semibold tracking-tight">{APP_NAME}</span>
        </Link>
        <div className="order-3 w-full min-w-0 lg:order-2 lg:flex lg:w-auto lg:flex-1 lg:justify-center">
          <AppNav />
        </div>
        <div className="order-2 ml-auto flex items-center gap-2 lg:order-3">
          {controls}
          {signOut}
        </div>
      </div>
    </header>
  );
}
