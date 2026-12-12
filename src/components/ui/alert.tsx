import type { ReactNode } from 'react';
import { cx } from '@/lib/utils/cx';

type AlertProps = {
  tone?: 'error' | 'success';
  children: ReactNode;
};

export function Alert({ tone = 'error', children }: AlertProps) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx(
        'rounded-md border px-3 py-2 text-sm',
        tone === 'error' ? 'border-danger text-danger' : 'border-accent text-accent',
      )}
    >
      {children}
    </p>
  );
}
