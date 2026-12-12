import type { ComponentProps } from 'react';
import { cx } from '@/lib/utils/cx';

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cx('rounded-lg border border-border bg-surface p-6', className)} {...props} />;
}
