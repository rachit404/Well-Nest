import { useRef, useState } from 'react';
import { Save } from 'lucide-react';
import { SelectInput } from '@/components/ui/form-controls';
import { Button } from '@/components/ui/button';
import { PbAccountDialog } from './PbAccountDialog';
import type { LocalRow } from '../lib/pb-checks';
import type { PbAccountRecord } from '../types/pb.types';

type Props = {
  accounts: PbAccountRecord[];
  accountId: string;
  onAccountChange: (id: string) => void;
  rows: LocalRow[];
  batchId: string;
  matches: number;
  issues: number;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  onSaved: (ids: Set<string>) => void;
  onConflict: () => void;
};

export function PbReviewFooter({ accounts, accountId, onAccountChange, rows, batchId,
  matches, issues, saving, setSaving, onSaved, onConflict }: Props) {
  const inFlight = useRef(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<LocalRow[]>();
  const [conflict, setConflict] = useState(false);
  const account = accounts.find(item => item.id === accountId);
  const incomplete = rows.filter(row => row.missingBalance || !row.amount ||
    !row.particulars.trim() || row.particulars.trim().length > 240 || row.chequeNo.trim().length > 40 ||
    row.withdrawals && row.deposits || (row.drCr === 'DR' ? row.withdrawals : row.deposits) !== row.amount);
  const needsConfirmation = issues > 0 || conflict;
  const ready = account && rows.length && !incomplete.length && (!needsConfirmation || confirmed === rows);

  async function save() {
    if (!ready || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/pb/review', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'manual',
        signal: AbortSignal.timeout(90000),
        body: JSON.stringify({
          accountId, batchId, keepMatches: (matches > 0 || conflict) && confirmed === rows,
          rows: rows.map(({ rowId, date, particulars, chequeNo, drCr, amount, balance, tds, sourcePage }) =>
            ({ rowId, date, particulars, chequeNo, drCr, amount, balance, tds, sourcePage })),
        }),
      });
      if (response.type === 'opaqueredirect' || response.status === 401) {
        setError('Sign in again in another tab, then retry here.');
        return;
      }
      const result = await response.json();
      if (response.status === 409 && result.conflict) {
        setConflict(true);
        setConfirmed(undefined);
        setError('A matching transaction was found. Review the entries before saving again.');
        onConflict();
        return;
      }
      if (!response.ok || !Array.isArray(result.saved)) {
        setError(result.error || 'Save failed. Your review is still here.');
        return;
      }
      const saved = new Set<string>(result.saved);
      if (saved.size < rows.length) setError(`${saved.size} saved. ${rows.length - saved.size} still pending. Retry to save the rest.`);
      if (saved.size) onSaved(saved);
    } catch {
      setError('Could not confirm the save. Retry this review safely when connected.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <footer className="sticky bottom-0 z-10 -mx-5 -mb-5 space-y-2 border-t border-border bg-surface px-5 py-3 text-xs shadow-lg [@media(max-height:480px)]:static">
      {error && <p role="alert" className="text-danger">{error}</p>}
      {incomplete.length > 0 ? <p className="text-warning">Correct or exclude {incomplete.length} incomplete transactions before saving.</p>
        : needsConfirmation && <label className="flex items-center gap-2">
          <input type="checkbox" checked={confirmed === rows} disabled={saving}
            onChange={event => setConfirmed(event.target.checked ? rows : undefined)} />
          {matches || conflict ? 'Keep matching entries and save all included rows after review.' : 'I’ve checked the flagged transactions.'}
        </label>}
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-36 flex-1">
          <p className="text-sm font-semibold">{rows.length} to save · {matches} matching · {issues} to review</p>
          <p className="text-muted-foreground">Saves all included rows across filters and pages to your account.</p>
        </div>
        {accounts.length > 0 && <div className="w-full min-w-0 sm:w-64">
          <SelectInput placement="above" aria-label="Save to account"
            value={account?.id ?? ''} disabled={saving} onChange={event => onAccountChange(event.target.value)}>
            <option value="" disabled>Choose account</option>
            {accounts.map(item => <option key={item.id} value={item.id}>{item.accountName} · {item.bankName}{item.accountNumber && ' •' + item.accountNumber.slice(-4)}</option>)}
          </SelectInput>
        </div>}
        {!saving && <PbAccountDialog triggerSize="md" onCreated={onAccountChange} />}
        <Button disabled={!ready || saving} data-activity="review.save" onClick={save}><Save size={16} />{saving ? 'Saving…' : 'Save'}</Button>
      </div>
    </footer>
  );
}
