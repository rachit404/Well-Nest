'use client';

import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { reconcileAccountAction } from '@/features/finance/actions';
import { FormField } from '@/components/ui/form-field';
import { SelectInput, TextInput } from '@/components/ui/form-controls';
import { formatPaise, parseRupeesToPaise } from '@/lib/money/inr';

type BalanceReconciliationProps = {
  accounts: { id: string; name: string }[];
};

export function BalanceReconciliation({ accounts }: BalanceReconciliationProps) {
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [statementBalance, setStatementBalance] = useState('');
  const [statementDate, setStatementDate] = useState('');
  const [checked, setChecked] = useState(false);
  const [recordedBalance, setRecordedBalance] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const account = accounts.find((candidate) => candidate.id === accountId);
  const statementPaise = parseRupeesToPaise(statementBalance);
  const compareBalances = () => {
    setError(null);
    setChecked(false);
    startTransition(async () => {
      const result = await reconcileAccountAction(accountId, statementDate);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if ('recordedBalancePaise' in result) {
        setRecordedBalance(result.recordedBalancePaise);
        setChecked(true);
      }
    });
  };

  return (
    <section aria-labelledby="reconciliation-heading" className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
      <div>
        <h2 id="reconciliation-heading" className="font-semibold">Balance check</h2>
        <p className="mt-1 text-sm text-muted-foreground">Compare a statement balance with the balance calculated from your records.</p>
      </div>
      {accounts.length === 0 ? (
        <p className="text-sm text-muted-foreground">Add an account before reconciling a balance.</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="reconcile-account" label="Account">
              <SelectInput
                id="reconcile-account"
                value={accountId}
                onChange={(event) => {
                  setAccountId(event.currentTarget.value);
                  setChecked(false);
                }}
              >
                {accounts.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
              </SelectInput>
            </FormField>
            <FormField id="reconcile-date" label="Statement date">
              <TextInput
                id="reconcile-date"
                type="date"
                value={statementDate}
                onChange={(event) => {
                  setStatementDate(event.currentTarget.value);
                  setChecked(false);
                }}
              />
            </FormField>
            <FormField id="reconcile-balance" label="Statement balance (INR)">
              <TextInput
                id="reconcile-balance"
                inputMode="decimal"
                value={statementBalance}
                onChange={(event) => {
                  setStatementBalance(event.currentTarget.value);
                  setChecked(false);
                  setRecordedBalance(null);
                }}
                placeholder="0.00"
              />
            </FormField>
          </div>
          <button
            type="button"
            className="cursor-pointer self-start rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed"
            disabled={statementPaise === null || !account || !statementDate || isPending}
            onClick={compareBalances}
          >
            {isPending ? 'Comparing…' : 'Compare balances'}
          </button>
          {error ? <Alert>{error}</Alert> : null}
          {checked && account && statementPaise !== null && recordedBalance !== null ? (
            <Alert tone={statementPaise === recordedBalance ? 'success' : 'warning'}>
              {statementPaise === recordedBalance
                ? `Balances match at ${formatPaise(statementPaise)} on ${statementDate}.`
                : `Difference on ${statementDate}: ${formatPaise(statementPaise - recordedBalance)} (statement minus recorded balance of ${formatPaise(recordedBalance)}).`}
            </Alert>
          ) : null}
        </>
      )}
    </section>
  );
}
