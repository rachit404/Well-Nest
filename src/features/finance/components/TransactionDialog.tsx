'use client';

import { ActionDialog } from '@/components/ui/action-dialog';
import type { ButtonVariant } from '@/components/ui/button';
import { createTransactionAction, updateTransactionAction } from '@/features/finance/actions';
import { emptyTransactionFormValues, toTransactionFormValues } from '@/features/finance/lib/form-values';
import { TransactionForm } from '@/features/finance/components/TransactionForm';
import type { TransactionRecord } from '@/features/finance/types/finance.types';

type AccountOption = { id: string; name: string };

type TransactionDialogProps = {
  accounts: AccountOption[];
  today: string;
  transaction?: TransactionRecord;
  triggerLabel: string;
  triggerVariant?: ButtonVariant;
};

export function TransactionDialog({
  accounts,
  today,
  transaction,
  triggerLabel,
  triggerVariant,
}: TransactionDialogProps) {
  const isEditing = transaction !== undefined;

  return (
    <ActionDialog
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
      title={isEditing ? 'Edit transaction' : 'Add transaction'}
      description="Transfers move money between two of your accounts. They do not count as income or spending."
    >
      {(close) => (
        <TransactionForm
          accounts={accounts}
          defaultValues={
            transaction ? toTransactionFormValues(transaction) : emptyTransactionFormValues(accounts, today)
          }
          submitLabel={isEditing ? 'Save changes' : 'Add transaction'}
          onSubmit={(values) =>
            transaction ? updateTransactionAction(transaction.id, values) : createTransactionAction(values)
          }
          onClose={close}
        />
      )}
    </ActionDialog>
  );
}
