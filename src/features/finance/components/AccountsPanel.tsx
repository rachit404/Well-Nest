import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { EmptyState } from '@/components/ui/empty-state';
import { deleteAccountAction } from '@/features/finance/actions';
import { AccountDialog } from '@/features/finance/components/AccountDialog';
import { ACCOUNT_KIND_LABELS, type AccountWithBalance } from '@/features/finance/types/finance.types';
import { formatPaise } from '@/lib/money/inr';

type AccountsPanelProps = {
  accounts: AccountWithBalance[];
};

export function AccountsPanel({ accounts }: AccountsPanelProps) {
  return (
    <section aria-labelledby="accounts-heading" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="accounts-heading" className="text-lg font-semibold tracking-tight">
          Accounts
        </h2>
        <AccountDialog />
      </div>

      {accounts.length === 0 ? (
        <EmptyState title="No accounts yet" description="Add a bank account, wallet or cash to start tracking." />
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {accounts.map((account) => (
            <li key={account.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{account.name}</p>
                <p className="text-sm text-muted-foreground">{ACCOUNT_KIND_LABELS[account.kind]}</p>
              </div>
              <div className="flex items-center gap-3">
                <p className="font-medium tabular-nums">{formatPaise(account.balancePaise)}</p>
                <DeleteRecordButton id={account.id} recordLabel={account.name} deleteAction={deleteAccountAction} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
