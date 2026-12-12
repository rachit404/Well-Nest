import { paiseToRupeesInput } from '@/lib/money/inr';
import type { TransactionFormValues } from '@/features/finance/schemas/finance.schema';
import { EXPENSE_CATEGORIES, type TransactionRecord } from '@/features/finance/types/finance.types';

export function emptyTransactionFormValues(accounts: { id: string }[], today: string): TransactionFormValues {
  return {
    type: 'expense',
    amount: '',
    occurredOn: today,
    category: EXPENSE_CATEGORIES[0],
    accountId: accounts[0]?.id ?? '',
    destinationAccountId: '',
    paymentMethod: 'upi',
    description: '',
  };
}

export function toTransactionFormValues(transaction: TransactionRecord): TransactionFormValues {
  return {
    type: transaction.type,
    amount: paiseToRupeesInput(transaction.amountPaise),
    occurredOn: transaction.occurredOn,
    category: transaction.category,
    accountId: transaction.accountId,
    destinationAccountId: transaction.destinationAccountId ?? '',
    paymentMethod: transaction.paymentMethod,
    description: transaction.description,
  };
}
