'use client';

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import type { ToastScope } from '@/components/ui/toast';
import type { ActionResult } from '@/lib/actions/run-action';

type DeleteRecordButtonProps = {
  id: string;
  recordLabel: string;
  deleteAction: (id: string) => Promise<ActionResult>;
  scope?: ToastScope;
};

export function DeleteRecordButton({ id, recordLabel, deleteAction, scope }: DeleteRecordButtonProps) {
  return (
    <ConfirmationDialog
      triggerLabel="Delete"
      title={`Delete ${recordLabel}?`}
      description="This cannot be undone."
      confirmLabel="Delete"
      scope={scope}
      onConfirm={async () => {
        const result = await deleteAction(id);
        return result.ok ? null : result.error;
      }}
    />
  );
}
