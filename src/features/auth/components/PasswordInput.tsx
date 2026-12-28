'use client';

import { useState, type ComponentProps } from 'react';
import { TextInput } from '@/components/ui/form-controls';
import { cx } from '@/lib/utils/cx';

export function PasswordInput({ className, ...props }: ComponentProps<'input'>) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="relative">
      <TextInput
        {...props}
        type={isVisible ? 'text' : 'password'}
        className={cx('pr-20', className)}
      />
      <button
        type="button"
        aria-pressed={isVisible}
        onClick={() => setIsVisible((current) => !current)}
        className="absolute inset-y-0 right-0 flex cursor-pointer items-center rounded-r-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {isVisible ? 'Hide' : 'Show'}
        <span className="sr-only"> password</span>
      </button>
    </div>
  );
}
