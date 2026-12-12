import type { ComponentProps } from 'react';
import { cx } from '@/lib/utils/cx';

const controlBase =
  'w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50 aria-[invalid=true]:border-danger';

export function TextInput({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cx(controlBase, 'h-10', className)} {...props} />;
}

export function SelectInput({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select className={cx(controlBase, 'h-10 pr-8', className)} {...props}>
      {children}
    </select>
  );
}

export function TextArea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cx(controlBase, 'min-h-24 py-2', className)} {...props} />;
}

type CheckboxFieldProps = Omit<ComponentProps<'input'>, 'type'> & { label: string };

export function CheckboxField({ label, className, ...props }: CheckboxFieldProps) {
  return (
    <label className={cx('inline-flex items-center gap-2 text-sm', className)}>
      <input type="checkbox" className="size-4 accent-accent" {...props} />
      {label}
    </label>
  );
}
