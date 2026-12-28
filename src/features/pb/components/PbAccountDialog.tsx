'use client';

import { useState, useTransition } from 'react';
import { ActionDialog } from '@/components/ui/action-dialog';
import { Alert } from '@/components/ui/alert';
import { Button, type ButtonSize } from '@/components/ui/button';
import { TextInput } from '@/components/ui/form-controls';
import { createPbAccountAction } from '@/features/pb/actions';

function isErrorResult(result: { ok: boolean; error?: string }): result is { ok: false; error: string } {
  return !result.ok && 'error' in result;
}

export function PbAccountDialog({ triggerSize }: { triggerSize?: ButtonSize } = {}) {
  return (
    <ActionDialog triggerLabel="Add bank account" triggerVariant="secondary" triggerSize={triggerSize} title="Add bank account" description="Create a separate PB account for each bank statement account.">
      {(close) => <PbAccountForm onClose={close} />}
    </ActionDialog>
  );
}

function PbAccountForm({ onClose }: { onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setError(null);
        startTransition(async () => {
          const result = await createPbAccountAction({
            accountName: form.get('accountName'),
            bankName: form.get('bankName'),
            accountNumber: form.get('accountNumber'),
          });
          if (isErrorResult(result)) setError(result.error);
          else onClose();
        });
      }}
    >
      {error ? <Alert tone="error" scope="pb">{error}</Alert> : null}
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Account name
        <TextInput name="accountName" required placeholder="Salary account" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Bank name
        <TextInput name="bankName" required placeholder="HDFC Bank" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Account number
        <TextInput name="accountNumber" placeholder="Optional" />
      </label>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={isPending}>{isPending ? 'Saving…' : 'Add account'}</Button>
      </div>
    </form>
  );
}
