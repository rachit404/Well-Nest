import type { ReactNode } from 'react';
import { cx } from '@/lib/utils/cx';

const toneClasses = {
  neutral: 'border-border text-muted-foreground',
  accent: 'border-accent text-accent',
  danger: 'border-danger text-danger',
} as const;

export type StatusTone = keyof typeof toneClasses;

type StatusBadgeProps = {
  tone?: StatusTone;
  children: ReactNode;
};

export function StatusBadge({ tone = 'neutral', children }: StatusBadgeProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-sm font-medium whitespace-nowrap',
        toneClasses[tone],
      )}
    >
      {children}
    </span>
  );
}
