'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Landmark } from 'lucide-react';
import { PbLocalReview } from './PbLocalReview';
import type { DevOcr } from '../lib/pb-review';
import { useRouter } from 'next/navigation';
import { PbAccountSettingsDialog } from '@/features/pb/components/PbAccountSettingsDialog';
import { PbEntryTable } from '@/features/pb/components/PbEntryTable';
import { PbExportControls } from '@/features/pb/components/PbExportControls';
import type { PbAccountRecord, PbEntryRecord } from '@/features/pb/types/pb.types';

type Props = {
  devOcr?: DevOcr;
  accounts: PbAccountRecord[];
  deletedAccounts: PbAccountRecord[];
  entries: PbEntryRecord[];
  /** Advanced mode adds categories and bulk actions. */
  advanced: boolean;
};

export function PbWorkspace({ accounts = [], deletedAccounts = [], entries = [], advanced, devOcr }: Props) {
  const initializedAccount = useRef(accounts.length > 0);
  const router = useRouter();
  const [ledgerVersion, setLedgerVersion] = useState(0);
  const [selectedAccount, setSelectedAccount] = useState(accounts[0]?.id ?? '');
  useEffect(() => {
    if (!initializedAccount.current && accounts[0]) {
      setSelectedAccount(accounts[0].id);
      initializedAccount.current = true;
    }
  }, [accounts]);

  const accountEntries = useMemo(
    () => entries.filter((entry) => !selectedAccount || entry.accountId === selectedAccount),
    [entries, selectedAccount],
  );
  const selected = accounts.find((account) => account.id === selectedAccount);

  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5">
      <section className="grid gap-3 lg:grid-cols-[minmax(17rem,0.85fr)_minmax(0,2.15fr)]">
        <section className="flex min-h-36 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="pt-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Account details</p>
            <PbAccountSettingsDialog
              accounts={accounts}
              deletedAccounts={deletedAccounts}
              selectedAccountId={selectedAccount}
              onAccountChange={setSelectedAccount}
            />
          </div>
          <div className="flex items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Landmark aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              {selected ? (
                <>
                  <h2 className="truncate text-base font-semibold leading-snug">{selected.accountName}</h2>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">{selected.bankName}</p>
                  {selected.accountNumber ? <p className="mt-0.5 text-xs text-muted-foreground">Ending in {selected.accountNumber.slice(-4)}</p> : null}
                </>
              ) : (
                <>
                  <h2 className="text-base font-semibold">All accounts</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {accounts.length} bank account{accounts.length === 1 ? '' : 's'} available
                  </p>
                </>
              )}
            </div>
          </div>
        </section>

        <PbExportControls selectedAccountId={selectedAccount} selectedAccountName={selected?.accountName} />
      </section>

      <PbLocalReview advanced={advanced} savedEntries={accountEntries} devOcr={devOcr}
        accounts={accounts} accountId={selectedAccount} onAccountChange={setSelectedAccount}
        onSaved={() => {
          setLedgerVersion(version => version + 1);
          router.refresh();
        }} />

      <PbEntryTable
        key={ledgerVersion}
        entries={entries}
        accounts={accounts}
        deletedAccounts={deletedAccounts}
        selectedAccountId={selectedAccount}
        onAccountChange={setSelectedAccount}
        advanced={advanced}
      />
    </div>
  );
}
