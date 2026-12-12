import { EmptyState } from '@/components/ui/empty-state';
import { TransactionRowActions } from '@/features/finance/components/TransactionRowActions';
import {
  PAYMENT_METHOD_LABELS,
  TRANSACTION_TYPE_LABELS,
  type TransactionRecord,
} from '@/features/finance/types/finance.types';
import { formatPaise } from '@/lib/money/inr';
import { formatIsoDate } from '@/lib/time/zoned-date';
import { cx } from '@/lib/utils/cx';

type AccountOption = { id: string; name: string };

type TransactionTableProps = {
  transactions: TransactionRecord[];
  accounts: AccountOption[];
  today: string;
};

const AMOUNT_PREFIX = { income: '+', expense: '-', transfer: '' } as const;

export function TransactionTable({ transactions, accounts, today }: TransactionTableProps) {
  if (transactions.length === 0) {
    return (
      <EmptyState
        title="No transactions for this view"
        description="Try another month or filter, or add a transaction."
      />
    );
  }

  const accountNames = new Map(accounts.map((account) => [account.id, account.name]));

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <caption className="sr-only">Transactions for the selected month</caption>
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Date
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Details
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Account
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Amount
            </th>
            <th scope="col" className="px-4 py-3">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {transactions.map((transaction) => {
            const isTransfer = transaction.type === 'transfer';
            const accountLabel = isTransfer
              ? `${accountNames.get(transaction.accountId) ?? 'Unknown'} to ${
                  accountNames.get(transaction.destinationAccountId ?? '') ?? 'Unknown'
                }`
              : (accountNames.get(transaction.accountId) ?? 'Unknown');

            return (
              <tr key={transaction.id} className="align-top">
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                  {formatIsoDate(transaction.occurredOn)}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{transaction.description || transaction.category}</p>
                  <p className="text-muted-foreground">
                    {TRANSACTION_TYPE_LABELS[transaction.type]} · {transaction.category} ·{' '}
                    {PAYMENT_METHOD_LABELS[transaction.paymentMethod]}
                  </p>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{accountLabel}</td>
                <td
                  className={cx(
                    'px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums',
                    transaction.type === 'income' && 'text-success',
                  )}
                >
                  {AMOUNT_PREFIX[transaction.type]}
                  {formatPaise(transaction.amountPaise)}
                </td>
                <td className="px-4 py-3">
                  <TransactionRowActions transaction={transaction} accounts={accounts} today={today} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
