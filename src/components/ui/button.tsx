import type { ButtonHTMLAttributes } from 'react';
import { cx } from '@/lib/utils/cx';

const variantClasses = {
  primary: 'bg-accent text-accent-foreground hover:opacity-90',
  secondary: 'border border-border bg-surface text-foreground hover:bg-muted',
  ghost: 'text-foreground hover:bg-muted',
  danger: 'border border-danger/40 bg-danger-soft text-danger hover:opacity-90',
} as const;

const sizeClasses = {
  sm: 'h-7 px-2.5 text-xs',
  md: 'h-9 px-3.5 text-sm',
  icon: 'size-8 p-0',
  iconLg: 'size-10 p-0',
} as const;

export type ButtonVariant = keyof typeof variantClasses;
export type ButtonSize = keyof typeof sizeClasses;

type ButtonStyleOptions = {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

/* Shared with Link elements that need button styling. */
export function buttonClassName({ variant = 'primary', size = 'md' }: ButtonStyleOptions = {}): string {
  return cx(
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-md font-medium transition-colors',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
    'disabled:pointer-events-none disabled:opacity-50',
    variantClasses[variant],
    sizeClasses[size],
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyleOptions;

export function Button({ variant, size, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cx(buttonClassName({ variant, size }), className)} {...props} />;
}
