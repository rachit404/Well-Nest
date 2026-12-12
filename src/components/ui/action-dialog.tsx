'use client';

import { useState, type ReactNode } from 'react';
import { Button, type ButtonVariant } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

type ActionDialogProps = {
  triggerLabel: string;
  triggerVariant?: ButtonVariant;
  title: string;
  description?: string;
  /** Rendered only while open, so forms reset every time the dialog opens. */
  children: (close: () => void) => ReactNode;
};

export function ActionDialog({
  triggerLabel,
  triggerVariant = 'secondary',
  title,
  description,
  children,
}: ActionDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <>
      <Button variant={triggerVariant} size="sm" onClick={() => setIsOpen(true)}>
        {triggerLabel}
      </Button>
      <Dialog open={isOpen} onClose={close} title={title} description={description}>
        {isOpen ? children(close) : null}
      </Dialog>
    </>
  );
}
