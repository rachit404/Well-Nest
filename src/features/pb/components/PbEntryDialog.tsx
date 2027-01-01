'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Pencil } from 'lucide-react';
import { ActionDialog } from '@/components/ui/action-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SelectInput, TextInput } from '@/components/ui/form-controls';
import { createPbEntryAction, deletePbEntryAction, updatePbEntryAction } from '@/features/pb/actions';
import type { PbAccountRecord, PbEntryRecord } from '@/features/pb/types/pb.types';
import { DeleteRecordButton } from '@/components/records/delete-record-button';

type Props = {
  accounts: PbAccountRecord[];
  entry?: PbEntryRecord;
  defaultAccountId?: string;
};

function isErrorResult(result: { ok: boolean; error?: string }): result is { ok: false; error: string } {
  return !result.ok && 'error' in result;
}

export function PbEntryDialog({ accounts, entry, defaultAccountId }: Props) {
  return (
    <ActionDialog
      triggerLabel={entry ? 'Edit' : 'Add entry'}
      triggerVariant={entry ? 'ghost' : 'secondary'}
      triggerSize={entry ? 'icon' : 'sm'}
      triggerIcon={entry ? <Pencil aria-hidden="true" className="size-4" /> : undefined}
      triggerAriaLabel={entry ? `Edit entry${entry.particulars ? `: ${entry.particulars}` : ''}` : undefined}
      triggerClassName={entry ? 'border border-border bg-surface shadow-sm hover:border-accent hover:text-accent hover:shadow-md' : undefined}
      title={entry ? 'Edit PB entry' : 'Add PB entry'}
      description="Manual entries use the same bank statement columns."
    >
      {(close) => <PbEntryForm accounts={accounts} entry={entry} defaultAccountId={defaultAccountId} onClose={close} />}
    </ActionDialog>
  );
}

function PbEntryForm({ accounts, entry, defaultAccountId, onClose }: Props & { onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const number = (name: string) => Number(form.get(name) || 0);
    const input = {
      accountId: String(form.get('accountId') || ''),
      date: String(form.get('date') || ''),
      chequeNo: String(form.get('chequeNo') || ''),
      bankName: String(form.get('bankName') || ''),
      particulars: String(form.get('particulars') || ''),
      withdrawals: number('withdrawals'),
      deposits: number('deposits'),
      drCr: String(form.get('drCr') || 'DR') as 'DR' | 'CR',
      balance: number('balance'),
      amount: number('amount'),
      tds: number('tds'),
      netAmount: number('netAmount'),
      sourceFileName: entry?.sourceFileName ?? null,
      sourcePage: entry?.sourcePage ?? null,
    };
    setError(null);
    startTransition(async () => {
      const result = entry ? await updatePbEntryAction(entry.id, input) : await createPbEntryAction(input);
      if (isErrorResult(result)) setError(result.error);
      else onClose();
    });
  };

  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
      {error ? <div className="sm:col-span-2"><Alert tone="error" scope="pb">{error}</Alert></div> : null}
      <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
        Bank account
        <SelectInput name="accountId" defaultValue={entry?.accountId ?? defaultAccountId ?? ''} required>
          <option value="">Select account</option>
          {accounts.map((account) => <option key={account.id} value={account.id}>{account.accountName} — {account.bankName}</option>)}
        </SelectInput>
      </label>
      {[
        ['date', 'DATE', entry?.date ?? '', 'date'],
        ['chequeNo', 'CHQUE NO.', entry?.chequeNo ?? '', 'text'],
        ['bankName', 'BANK NAME', entry?.bankName ?? accounts.find((a) => a.id === (entry?.accountId ?? defaultAccountId))?.bankName ?? '', 'text'],
        ['particulars', 'PARTICULARS', entry?.particulars ?? '', 'text'],
      ].map(([name, label, value, type]) => (
        <label key={name} className="flex flex-col gap-1.5 text-sm font-medium">
          {label}
          <TextInput name={name} type={type} defaultValue={value} />
        </label>
      ))}
      {[
        { name: 'withdrawals', label: 'WITHDRAWLS', value: entry?.withdrawals ?? 0 },
        { name: 'deposits', label: 'DEPOSITS', value: entry?.deposits ?? 0 },
        { name: 'balance', label: 'BALANCE', value: entry?.balance ?? 0 },
        { name: 'amount', label: 'AMOUNT', value: entry?.amount ?? 0 },
        { name: 'tds', label: 'TDS', value: entry?.tds ?? 0 },
        { name: 'netAmount', label: 'Net Amt', value: entry?.netAmount ?? 0 },
      ].map(({ name, label, value }) => (
        <label key={name} className="flex flex-col gap-1.5 text-sm font-medium">
          {label}
          <TextInput name={name} type="number" min={name === 'balance' ? undefined : '0'} step="0.01" defaultValue={String(value)} />
        </label>
      ))}
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        DR/CR
        <SelectInput name="drCr" defaultValue={entry?.drCr ?? 'DR'}>
          <option value="DR">DR</option>
          <option value="CR">CR</option>
        </SelectInput>
      </label>
      <div className="flex items-end justify-between gap-2 sm:col-span-2">
        {entry ? <DeleteRecordButton id={entry.id} recordLabel="PB entry" deleteAction={deletePbEntryAction} scope="pb" /> : <span />}
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={isPending}>{isPending ? 'Saving…' : entry ? 'Save changes' : 'Add entry'}</Button>
        </div>
      </div>
    </form>
  );
}
