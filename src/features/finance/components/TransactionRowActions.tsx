'use client';

import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { deleteTransactionAction } from '@/features/finance/actions';
import { TransactionDialog } from '@/features/finance/components/TransactionDialog';
import type { TransactionRecord } from '@/features/finance/types/finance.types';

type AccountOption = { id: string; name: string };

type TransactionRowActionsProps = {
  transaction: TransactionRecord;
  accounts: AccountOption[];
  today: string;
};

export function TransactionRowActions({ transaction, accounts, today }: TransactionRowActionsProps) {
  const recordLabel = transaction.description || transaction.category;

  return (
    <div className="flex justify-end gap-2">
      <TransactionDialog
        accounts={accounts}
        today={today}
        transaction={transaction}
        triggerLabel="Edit"
        triggerVariant="ghost"
      />
      <DeleteRecordButton id={transaction.id} recordLabel={recordLabel} deleteAction={deleteTransactionAction} />
    </div>
  );
}
