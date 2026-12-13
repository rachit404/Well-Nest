import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react';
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

const TYPE_STYLES = {
  income: { icon: ArrowDownLeft, amount: 'text-success', tile: 'bg-success-soft text-success' },
  expense: { icon: ArrowUpRight, amount: 'text-danger', tile: 'bg-danger-soft text-danger' },
  transfer: { icon: ArrowLeftRight, amount: 'text-info', tile: 'bg-info-soft text-info' },
} as const;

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
    <>
      <ul aria-label="Transactions for the selected month" className="flex flex-col gap-3 xl:hidden">
        {transactions.map((transaction) => {
          const isTransfer = transaction.type === 'transfer';
          const style = TYPE_STYLES[transaction.type];
          const TypeIcon = style.icon;
          const accountLabel = isTransfer
            ? `${accountNames.get(transaction.accountId) ?? 'Unknown'} to ${
                accountNames.get(transaction.destinationAccountId ?? '') ?? 'Unknown'
              }`
            : (accountNames.get(transaction.accountId) ?? 'Unknown');

          return (
            <li key={transaction.id} className="rounded-xl border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className={cx('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg', style.tile)}
                  >
                    <TypeIcon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="break-words font-medium">{transaction.description || transaction.category}</p>
                    <p className="text-sm text-muted-foreground">
                      {TRANSACTION_TYPE_LABELS[transaction.type]} · {transaction.category} ·{' '}
                      {PAYMENT_METHOD_LABELS[transaction.paymentMethod]}
                    </p>
                  </div>
                </div>
                <span className={cx('shrink-0 whitespace-nowrap text-right font-medium tabular-nums', style.amount)}>
                  {AMOUNT_PREFIX[transaction.type]}
                  {formatPaise(transaction.amountPaise)}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <time dateTime={transaction.occurredOn}>{formatIsoDate(transaction.occurredOn)}</time>
                <span className="break-words text-right">{accountLabel}</span>
              </div>
              <div className="mt-3 flex justify-end">
                <TransactionRowActions transaction={transaction} accounts={accounts} today={today} />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border border-border bg-surface xl:block">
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
              const style = TYPE_STYLES[transaction.type];
              const TypeIcon = style.icon;
              const accountLabel = isTransfer
                ? `${accountNames.get(transaction.accountId) ?? 'Unknown'} to ${
                    accountNames.get(transaction.destinationAccountId ?? '') ?? 'Unknown'
                  }`
                : (accountNames.get(transaction.accountId) ?? 'Unknown');

              return (
                <tr key={transaction.id} className="align-top transition-colors hover:bg-muted/60">
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                    {formatIsoDate(transaction.occurredOn)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className={cx('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg', style.tile)}
                      >
                        <TypeIcon className="size-4" />
                      </span>
                      <div className="flex flex-col">
                        <p className="font-medium">{transaction.description || transaction.category}</p>
                        <p className="text-muted-foreground">
                          {TRANSACTION_TYPE_LABELS[transaction.type]} · {transaction.category} ·{' '}
                          {PAYMENT_METHOD_LABELS[transaction.paymentMethod]}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{accountLabel}</td>
                  <td className={cx('px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums', style.amount)}>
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
    </>
  );
}
