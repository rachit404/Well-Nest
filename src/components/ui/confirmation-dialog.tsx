'use client';

import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import type { ToastScope } from '@/components/ui/toast';

type ConfirmationDialogProps = {
  triggerLabel: string;
  title: string;
  description: string;
  confirmLabel: string;
  scope?: ToastScope;
  /** Resolves to an error message to display, or null on success. */
  onConfirm: () => Promise<string | null>;
};

export function ConfirmationDialog({
  triggerLabel,
  title,
  description,
  confirmLabel,
  scope = 'global',
  onConfirm,
}: ConfirmationDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      const message = await onConfirm();
      if (message) setError(message);
      else setIsOpen(false);
    });
  };

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setIsOpen(true)}>
        {triggerLabel}
      </Button>
      <Dialog open={isOpen} onClose={() => setIsOpen(false)} title={title} description={description}>
        {error ? <Alert scope={scope}>{error}</Alert> : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setIsOpen(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleConfirm} disabled={isPending}>
            {isPending ? 'Working...' : confirmLabel}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
