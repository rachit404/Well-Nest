'use client';

import { useState, useTransition } from 'react';
import { ActionDialog } from '@/components/ui/action-dialog';
import { Alert } from '@/components/ui/alert';
import { Button, type ButtonSize } from '@/components/ui/button';
import { TextInput } from '@/components/ui/form-controls';
import { createPbAccountAction } from '@/features/pb/actions';

type AccountCreated = { onCreated?: (id: string) => void };

export function PbAccountDialog({ triggerSize, onCreated }: AccountCreated & { triggerSize?: ButtonSize } = {}) {
  return (
    <ActionDialog triggerLabel="Add bank account" triggerVariant="secondary" triggerSize={triggerSize} title="Add bank account" description="Create a separate PB account for each bank statement account.">
      {(close) => <PbAccountForm onClose={close} onCreated={onCreated} />}
    </ActionDialog>
  );
}

function PbAccountForm({ onClose, onCreated }: AccountCreated & { onClose: () => void }) {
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
          if (!result.ok) setError(result.error);
          else {
            onCreated?.(result.accountId);
            onClose();
          }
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
