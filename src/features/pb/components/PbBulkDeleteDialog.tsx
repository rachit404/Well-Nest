'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button, type ButtonSize } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/form-controls';
import { Dialog } from '@/components/ui/dialog';
import { useToastContext } from '@/components/ui/toast';
import { deleteAllPbEntriesAction, deletePbEntriesAction } from '@/features/pb/actions';

type Props = {
  /** When set, only these rows are deleted; omit to clear the whole PassBook. */
  entryIds?: string[];
  count: number;
  triggerLabel: string;
  triggerSize?: ButtonSize;
};

/** Advanced-mode bulk delete: the table's filtered rows, or every PassBook entry. */
export function PbBulkDeleteDialog({ entryIds, count, triggerLabel, triggerSize = 'sm' }: Props) {
  const router = useRouter();
  const { show } = useToastContext();
  const [isOpen, setIsOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const isFiltered = entryIds !== undefined;
  const rows = `${count} statement entr${count === 1 ? 'y' : 'ies'}`;

  const close = () => {
    setIsOpen(false);
    setAcknowledged(false);
    setError(null);
  };

  const confirm = () => {
    if (!isFiltered && !acknowledged) return;
    setError(null);
    startTransition(async () => {
      const result = isFiltered ? await deletePbEntriesAction(entryIds) : await deleteAllPbEntriesAction();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      show({ id: 'pb-bulk-delete', tone: 'success', scope: 'pb', message: `Deleted ${rows}.` });
      close();
      router.refresh();
    });
  };

  return (
    <>
      <Button type="button" variant="danger" size={triggerSize} onClick={() => setIsOpen(true)}>
        <Trash2 aria-hidden="true" className="size-4" />
        {triggerLabel}
      </Button>
      <Dialog
        open={isOpen}
        onClose={close}
        title={isFiltered ? 'Delete filtered rows?' : 'Delete all entries?'}
        description={
          isFiltered
            ? `Permanently delete the ${rows} that match the current search and date filters.`
            : `Permanently delete all ${rows} in your PassBook, across every bank account.`
        }
      >
        <div className="flex flex-col gap-4">
          {error ? <Alert tone="error" scope="pb">{error}</Alert> : null}
          <p className="rounded-lg border border-danger/40 bg-danger-soft/40 px-3.5 py-3 text-sm text-muted-foreground">
            This cannot be undone. Upload the statement again to restore the rows.
          </p>
          {isFiltered ? null : (
            <CheckboxField
              label="I understand this clears my entire PassBook."
              checked={acknowledged}
              onChange={(event) => setAcknowledged(event.currentTarget.checked)}
            />
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={isPending} onClick={close}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={isPending || (!isFiltered && !acknowledged)}
              onClick={confirm}
            >
              {isPending ? 'Deleting…' : isFiltered ? `Delete ${rows}` : 'Delete all entries'}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
