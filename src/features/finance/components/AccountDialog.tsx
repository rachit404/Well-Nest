'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ActionDialog } from '@/components/ui/action-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SelectInput, TextInput } from '@/components/ui/form-controls';
import { FormField } from '@/components/ui/form-field';
import { createAccountAction, updateAccountAction } from '@/features/finance/actions';
import type { z } from 'zod';
import { accountInputSchema } from '@/features/finance/schemas/finance.schema';
import { ACCOUNT_KIND_LABELS, ACCOUNT_KINDS, type AccountRecord } from '@/features/finance/types/finance.types';
import { paiseToRupeesInput } from '@/lib/money/inr';

type AccountFormValues = z.infer<typeof accountInputSchema>;

function AccountForm({ account, onClose }: { account?: AccountRecord; onClose: () => void }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const isEditing = Boolean(account);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AccountFormValues>({
    resolver: zodResolver(accountInputSchema),
    defaultValues: account
      ? {
          name: account.name,
          kind: account.kind,
          openingBalance: paiseToRupeesInput(account.openingBalancePaise),
        }
      : { name: '', kind: 'bank', openingBalance: '' },
  });

  const submit = (values: AccountFormValues) => {
    setServerError(null);
    startTransition(async () => {
      const result = account
        ? await updateAccountAction(account.id, values)
        : await createAccountAction(values);
      if (result.ok) {
        onClose();
      } else {
        setServerError(result.error);
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <FormField id={account ? `account-name-${account.id}` : 'account-name'} label="Account name" error={errors.name?.message}>
        <TextInput id={account ? `account-name-${account.id}` : 'account-name'} placeholder="HDFC Savings" {...register('name')} />
      </FormField>
      <FormField id={account ? `account-kind-${account.id}` : 'account-kind'} label="Type">
        <SelectInput id={account ? `account-kind-${account.id}` : 'account-kind'} {...register('kind')}>
          {ACCOUNT_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {ACCOUNT_KIND_LABELS[kind]}
            </option>
          ))}
        </SelectInput>
      </FormField>
      <FormField
        id={account ? `account-opening-${account.id}` : 'account-opening'}
        label="Opening balance (rupees)"
        error={errors.openingBalance?.message}
      >
        <TextInput
          id={account ? `account-opening-${account.id}` : 'account-opening'}
          inputMode="decimal"
          placeholder="0.00"
          {...register('openingBalance')}
        />
      </FormField>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={isPending}>
          {isPending ? 'Saving...' : isEditing ? 'Save changes' : 'Add account'}
        </Button>
      </div>
    </form>
  );
}

type AccountDialogProps = {
  account?: AccountRecord;
  triggerLabel?: string;
  triggerVariant?: 'primary' | 'secondary' | 'ghost';
};

export function AccountDialog({
  account,
  triggerLabel = account ? 'Edit' : 'Add account',
  triggerVariant = account ? 'ghost' : 'secondary',
}: AccountDialogProps) {
  return (
    <ActionDialog
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
      title={account ? `Edit ${account.name}` : 'Add account'}
      description="Accounts hold balances. Transactions and transfers update them."
    >
      {(close) => <AccountForm account={account} onClose={close} />}
    </ActionDialog>
  );
}
