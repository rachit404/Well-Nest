import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { EmptyState } from '@/components/ui/empty-state';
import { deleteAccountAction } from '@/features/finance/actions';
import { AccountDialog } from '@/features/finance/components/AccountDialog';
import { ACCOUNT_KIND_LABELS, type AccountWithBalance } from '@/features/finance/types/finance.types';
import { formatPaise } from '@/lib/money/inr';

type AccountsPanelProps = {
  accounts: AccountWithBalance[];
  compact?: boolean;
};

export function AccountsPanel({ accounts, compact = false }: AccountsPanelProps) {
  const positiveTotal = accounts.reduce(
    (sum, account) => sum + (account.balancePaise > 0 ? account.balancePaise : 0),
    0,
  );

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
          {accounts.map((account) => {
            const share =
              positiveTotal > 0 && account.balancePaise > 0
                ? Math.round((account.balancePaise / positiveTotal) * 100)
                : 0;

            return (
              <li key={account.id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{account.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {ACCOUNT_KIND_LABELS[account.kind]}
                      {positiveTotal > 0 && account.balancePaise > 0 ? ` · ${share}%` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <p className="mr-1 font-medium tabular-nums">{formatPaise(account.balancePaise)}</p>
                    {compact ? null : (
                      <>
                        <AccountDialog account={account} />
                        <DeleteRecordButton id={account.id} recordLabel={account.name} deleteAction={deleteAccountAction} />
                      </>
                    )}
                  </div>
                </div>
                {positiveTotal > 0 ? (
                  <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-info" style={{ width: `${share}%` }} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
