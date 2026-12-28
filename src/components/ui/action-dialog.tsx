'use client';

import { useState, type ReactNode } from 'react';
import { Button, type ButtonSize, type ButtonVariant } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

type ActionDialogProps = {
  triggerLabel: string;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  /** When set, the trigger renders as an icon-only button (used for compact row actions). */
  triggerIcon?: ReactNode;
  triggerAriaLabel?: string;
  triggerClassName?: string;
  title: string;
  description?: string;
  /** Rendered only while open, so forms reset every time the dialog opens. */
  children: (close: () => void) => ReactNode;
};

export function ActionDialog({
  triggerLabel,
  triggerVariant = 'secondary',
  triggerSize = 'sm',
  triggerIcon,
  triggerAriaLabel,
  triggerClassName,
  title,
  description,
  children,
}: ActionDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <>
      <Button
        variant={triggerVariant}
        size={triggerSize}
        aria-label={triggerIcon ? triggerAriaLabel ?? triggerLabel : undefined}
        title={triggerIcon ? triggerAriaLabel ?? triggerLabel : undefined}
        className={triggerClassName}
        onClick={() => setIsOpen(true)}
      >
        {triggerIcon ?? triggerLabel}
      </Button>
      <Dialog open={isOpen} onClose={close} title={title} description={description}>
        {isOpen ? children(close) : null}
      </Dialog>
    </>
  );
}
