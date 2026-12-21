'use client';

import { useState, useTransition } from 'react';
import { RotateCcw, Settings, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField, SelectInput } from '@/components/ui/form-controls';
import { Dialog } from '@/components/ui/dialog';
import { PbAccountDialog } from '@/features/pb/components/PbAccountDialog';
import {
  restorePbAccountAction,
  schedulePbAccountDeletionAction,
} from '@/features/pb/actions';
import type { PbAccountRecord } from '@/features/pb/types/pb.types';

type Props = {
  accounts: PbAccountRecord[];
  deletedAccounts: PbAccountRecord[];
  selectedAccountId: string;
  onAccountChange: (accountId: string) => void;
};

function getError(result: { ok: boolean; error?: string }): string | null {
  return result.ok ? null : result.error ?? 'The account setting could not be updated.';
}

function formatDate(value: Date | null | undefined): string {
  if (!value) return 'the scheduled date';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export function PbAccountSettingsDialog({
  accounts,
  deletedAccounts,
  selectedAccountId,
  onAccountChange,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingRestoreId, setPendingRestoreId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const selectedAccount = accounts.find((account) => account.id === selectedAccountId);

  const close = () => {
    setIsOpen(false);
    setConfirmingDelete(false);
    setAcknowledged(false);
    setError(null);
  };

  const scheduleDeletion = () => {
    if (!selectedAccount || !acknowledged) return;
    setError(null);
    startTransition(async () => {
      const actionError = getError(await schedulePbAccountDeletionAction(selectedAccount.id));
      if (actionError) {
        setError(actionError);
        return;
      }
      onAccountChange(accounts.find((account) => account.id !== selectedAccount.id)?.id ?? '');
      setConfirmingDelete(false);
      setAcknowledged(false);
    });
  };

  const restoreAccount = (accountId: string) => {
    setError(null);
    setPendingRestoreId(accountId);
    startTransition(async () => {
      const actionError = getError(await restorePbAccountAction(accountId));
      setError(actionError);
      setPendingRestoreId(null);
    });
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="md"
        aria-label="Account Settings"
        title="Account Settings"
        className="size-9 p-0"
        onClick={() => setIsOpen(true)}
      >
        <Settings aria-hidden="true" className="size-4" />
      </Button>
      <Dialog
        open={isOpen}
        onClose={close}
        title="Account Settings"
        description="Switch, add, restore, or schedule a bank account for deletion."
        size="wide"
      >
        {isOpen ? (
          <div className="flex flex-col gap-6">
            {error ? <Alert tone="error" scope="pb">{error}</Alert> : null}

            <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Bank account
                <SelectInput
                  value={selectedAccountId}
                  aria-label="Choose bank account"
                  onChange={(event) => {
                    onAccountChange(event.target.value);
                    setConfirmingDelete(false);
                    setAcknowledged(false);
                    setError(null);
                  }}
                >
                  <option value="">All accounts</option>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.accountName} — {account.bankName}
                    </option>
                  ))}
                </SelectInput>
              </label>
              <div className="flex flex-wrap gap-2">
                <PbAccountDialog />
                {selectedAccount ? (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      setError(null);
                      setConfirmingDelete(true);
                      setAcknowledged(false);
                    }}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                    Delete account
                  </Button>
                ) : null}
              </div>
            </section>

            {selectedAccount ? (
              <section className="rounded-xl border border-border bg-muted/30 p-4">
                <h3 className="text-sm font-semibold">Selected account</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {selectedAccount.accountName} · {selectedAccount.bankName}
                </p>
                {selectedAccount.accountNumber ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Account ending in {selectedAccount.accountNumber.slice(-4)}
                  </p>
                ) : null}
              </section>
            ) : null}

            {confirmingDelete && selectedAccount ? (
              <section className="flex flex-col gap-3 rounded-xl border border-danger/40 bg-danger-soft/40 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-danger">Schedule account deletion?</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    This hides the account and all its statement entries now. They will be permanently deleted after 14 days.
                    Restore the account before then to keep its data.
                  </p>
                </div>
                <CheckboxField
                  label="I understand this affects the account and all its entries."
                  checked={acknowledged}
                  onChange={(event) => setAcknowledged(event.currentTarget.checked)}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() => setConfirmingDelete(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={!acknowledged || isPending}
                    onClick={scheduleDeletion}
                  >
                    {isPending ? 'Scheduling…' : 'Confirm deletion'}
                  </Button>
                </div>
              </section>
            ) : null}

            <section className="flex flex-col gap-3">
              <div>
                <h3 className="text-sm font-semibold">Recently deleted</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Restore an account before its deletion date to recover it and its entries.
                </p>
              </div>
              {deletedAccounts.length === 0 ? (
                <p className="rounded-lg border border-border p-3 text-sm text-muted-foreground">
                  No accounts are scheduled for deletion.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {deletedAccounts.map((account) => (
                    <li
                      key={account.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning-soft/30 p-3"
                    >
                      <div>
                        <p className="text-sm font-medium">{account.accountName} · {account.bankName}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Permanently deleted after {formatDate(account.purgeAt)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isPending}
                        onClick={() => restoreAccount(account.id)}
                      >
                        <RotateCcw aria-hidden="true" className="size-4" />
                        {pendingRestoreId === account.id ? 'Restoring…' : 'Restore'}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
