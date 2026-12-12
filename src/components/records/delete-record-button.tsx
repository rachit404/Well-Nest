'use client';

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import type { ActionResult } from '@/lib/actions/run-action';

type DeleteRecordButtonProps = {
  id: string;
  recordLabel: string;
  deleteAction: (id: string) => Promise<ActionResult>;
};

export function DeleteRecordButton({ id, recordLabel, deleteAction }: DeleteRecordButtonProps) {
  return (
    <ConfirmationDialog
      triggerLabel="Delete"
      title={`Delete ${recordLabel}?`}
      description="This cannot be undone."
      confirmLabel="Delete"
      onConfirm={async () => {
        const result = await deleteAction(id);
        return result.ok ? null : result.error;
      }}
    />
  );
}
