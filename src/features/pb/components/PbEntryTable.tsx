'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, ArrowUpDown, Files, Search, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { SelectInput, TextInput } from '@/components/ui/form-controls';
import { PbInsights } from './PbInsights';
import { PbAccountSettingsDialog } from '@/features/pb/components/PbAccountSettingsDialog';
import { PbBulkDeleteDialog } from '@/features/pb/components/PbBulkDeleteDialog';
import { PbEntryDialog } from '@/features/pb/components/PbEntryDialog';
import { PbPrint, usePbAmounts } from './PbDisplay';
import { deletePbEntryAction } from '@/features/pb/actions';
import type { PbAccountRecord, PbEntryRecord } from '@/features/pb/types/pb.types';

type SortKey =
  | 'date'
  | 'chequeNo'
  | 'bankName'
  | 'particulars'
  | 'withdrawals'
  | 'deposits'
  | 'drCr'
  | 'balance'
  | 'amount'
  | 'tds'
  | 'netAmount';

type Props = {
  entries: PbEntryRecord[];
  accounts: PbAccountRecord[];
  deletedAccounts: PbAccountRecord[];
  selectedAccountId: string;
  onAccountChange: (accountId: string) => void;
  /** Advanced mode unlocks the bulk-delete actions. */
  advanced: boolean;
};

const pageSizeOptions = [10, 25, 50, 100];

/** Filterable, sortable, paginated statement-entry table for the selected account. */
export function PbEntryTable({ entries, accounts, deletedAccounts, selectedAccountId, onAccountChange, advanced }: Props) {
  const { hidden, money: formatStatementAmount } = usePbAmounts();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [tableFromDate, setTableFromDate] = useState('');
  const [tableToDate, setTableToDate] = useState('');
  const [tableSearch, setTableSearch] = useState('');
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const invalidDateRange = Boolean(tableFromDate && tableToDate && tableFromDate > tableToDate);

  // Selecting a different account filters the rows, so return to the first page (React's
  // documented "adjust state when props change" pattern; a useEffect here would cascade renders).
  const [prevAccountId, setPrevAccountId] = useState(selectedAccountId);
  if (prevAccountId !== selectedAccountId) {
    setPrevAccountId(selectedAccountId);
    setCurrentPage(1);
  }

  const tableFilteredEntries = useMemo(
    () =>
      entries.filter(
        (entry) =>
          !invalidDateRange &&
          (!selectedAccountId || entry.accountId === selectedAccountId) &&
          (!tableFromDate || entry.date >= tableFromDate) &&
          (!tableToDate || entry.date <= tableToDate) &&
          (!tableSearch.trim() || [
            entry.date,
            entry.chequeNo,
            entry.bankName,
            entry.particulars,
            entry.drCr,
            entry.withdrawals,
            entry.deposits,
            entry.balance,
            entry.amount,
            entry.tds,
            entry.netAmount,
          ].some((value) => String(value).toLocaleLowerCase().includes(tableSearch.trim().toLocaleLowerCase()))),
      ),
    [entries, selectedAccountId, tableFromDate, tableToDate, tableSearch, invalidDateRange],
  );
  const sortedEntries = useMemo(() => {
    if (!sortKey) return tableFilteredEntries;
    return [...tableFilteredEntries].sort((a, b) => {
      const left = a[sortKey];
      const right = b[sortKey];
      const comparison = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' });
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [tableFilteredEntries, sortKey, sortDirection]);
  const totalPages = Math.max(1, Math.ceil(sortedEntries.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageEntries = sortedEntries.slice((safePage - 1) * pageSize, safePage * pageSize);

  const filteredTotals = tableFilteredEntries.reduce(
    (totals, entry) => ({
      withdrawals: totals.withdrawals + entry.withdrawals,
      deposits: totals.deposits + entry.deposits,
      amount: totals.amount + entry.amount,
      tds: totals.tds + entry.tds,
      netAmount: totals.netAmount + entry.netAmount,
    }),
    { withdrawals: 0, deposits: 0, amount: 0, tds: 0, netAmount: 0 },
  );
  const latestBalance = tableFilteredEntries.reduce<PbEntryRecord | null>(
    (latest, entry) => !latest || entry.date > latest.date ? entry : latest,
    null,
  );

  const sortBy = (key: SortKey) => {
    setCurrentPage(1);
    if (sortKey === key) setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc');
    else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  return (
    <section aria-labelledby="pb-entries-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="pb-entries-heading" className="text-base font-semibold tracking-tight">Saved statement entries</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Edit any row to correct a statement reading.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PbPrint source="saved" rows={sortedEntries} account={accounts.find(account => account.id === selectedAccountId)?.accountName} />
          {advanced && entries.length > 0 ? (
            <PbBulkDeleteDialog count={entries.length} triggerLabel="Delete all entries" />
          ) : null}
          {accounts.length > 0 ? <PbEntryDialog accounts={accounts} defaultAccountId={selectedAccountId || undefined} /> : null}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3 sm:p-4">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(14rem,1.5fr)_repeat(2,minmax(9rem,1fr))_minmax(9rem,0.8fr)]">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            SEARCH ENTRIES
            <span className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <TextInput
                id="pb-search-saved"
                type="search"
                value={tableSearch}
                onChange={(event) => { setTableSearch(event.target.value); setCurrentPage(1); }}
                placeholder="Date, particulars, amount…"
                className="pl-9 text-foreground"
              />
            </span>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            FROM DATE
            <TextInput type="date" value={tableFromDate} aria-invalid={invalidDateRange} onChange={(event) => { setTableFromDate(event.target.value); setCurrentPage(1); }} className="text-foreground" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            TO DATE
            <TextInput type="date" value={tableToDate} aria-invalid={invalidDateRange} onChange={(event) => { setTableToDate(event.target.value); setCurrentPage(1); }} className="text-foreground" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            ROWS PER PAGE
            <SelectInput
              value={String(pageSize)}
              aria-label="Rows per page"
              onChange={(event) => { setPageSize(Number(event.target.value)); setCurrentPage(1); }}
              className="text-foreground"
            >
              {pageSizeOptions.map((option) => <option key={option} value={option}>{option} rows</option>)}
            </SelectInput>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex items-center gap-3">
            <p className="text-xs text-muted-foreground">
              {invalidDateRange ? 'Invalid date range' : `${tableFilteredEntries.length} matching entr${tableFilteredEntries.length === 1 ? 'y' : 'ies'} · totals include all pages`}
            </p>
            {invalidDateRange ? <Alert tone="warning" scope="pb">From date must be on or before the to date.</Alert> : null}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {(tableSearch || tableFromDate || tableToDate) ? (
              <button
                type="button"
                className="cursor-pointer text-xs font-medium text-accent hover:underline"
                onClick={() => {
                  setTableSearch('');
                  setTableFromDate('');
                  setTableToDate('');
                  setCurrentPage(1);
                }}
              >
                Clear table filters
              </button>
            ) : null}
            {advanced && !invalidDateRange && tableFilteredEntries.length > 0 ? (
              <PbBulkDeleteDialog
                entryIds={tableFilteredEntries.map((entry) => entry.id)}
                count={tableFilteredEntries.length}
                triggerLabel="Delete filtered rows"
              />
            ) : null}
          </div>
        </div>
      </div>

      {advanced && entries.length > 0 && <details className="rounded-xl border border-border bg-surface p-3">
        <summary className="cursor-pointer text-sm font-medium text-accent">Saved account analytics</summary>
        <div className="mt-3">
          <PbInsights key={selectedAccountId} rows={tableFilteredEntries} source="Saved" />
          {!tableFilteredEntries.length && <p className="text-sm text-muted-foreground">No entries match the table filters.</p>}
        </div>
      </details>}

      {tableFilteredEntries.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface px-5 py-10 text-center">
          <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Files aria-hidden="true" className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold">
              {entries.length === 0 ? 'No statement entries yet' : 'No entries match these table filters'}
            </p>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              {entries.length === 0
                ? 'Add an account and enter your first transaction, or drop a statement above for a local preview.'
                : 'Adjust or clear the search and date filters to see matching statement entries.'}
            </p>
          </div>
          <div className="flex gap-2">
            {accounts.length === 0
              ? (
                <PbAccountSettingsDialog
                  accounts={accounts}
                  deletedAccounts={deletedAccounts}
                  selectedAccountId={selectedAccountId}
                  onAccountChange={onAccountChange}
                />
              )
              : <PbEntryDialog accounts={accounts} defaultAccountId={selectedAccountId || undefined} />}
          </div>
        </div>
      ) : (
        <div className="pb-transactions pb-saved overflow-x-auto rounded-xl border border-border bg-surface">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs sm:hidden">
            <label htmlFor="pb-sort">Sort saved entries</label>
            <SelectInput id="pb-sort" className="h-8! px-2! text-xs!" value={sortKey ?? ''}
              onChange={event => sortBy(event.target.value as SortKey)}>
              <option value="" disabled>Choose column</option>
              {Object.entries({ date: 'Date', chequeNo: 'Cheque', bankName: 'Bank', particulars: 'Description',
                withdrawals: 'Money out', deposits: 'Money in', drCr: 'Direction', balance: 'Balance',
                amount: 'Amount', tds: 'TDS', netAmount: 'Net amount' }).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </SelectInput>
            <Button size="sm" className="h-8!" variant="secondary" disabled={!sortKey} onClick={() => sortKey && sortBy(sortKey)}>
              {sortDirection === 'asc' ? 'Ascending' : 'Descending'}
            </Button>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/70 text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <SortableHeader label="DATE" column="date" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                <SortableHeader label="Cheque" column="chequeNo" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                <SortableHeader label="BANK NAME" column="bankName" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                <SortableHeader label="PARTICULARS" column="particulars" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                <SortableHeader label="WITHDRAWALS" column="withdrawals" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                <SortableHeader label="DEPOSITS" column="deposits" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                <SortableHeader label="DR/CR" column="drCr" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                <SortableHeader label="BALANCE" column="balance" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                <SortableHeader label="AMOUNT" column="amount" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                <SortableHeader label="TDS" column="tds" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                <SortableHeader label="Net Amt" column="netAmount" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                {advanced && <th scope="col" className="px-3 py-2.5 font-semibold">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pageEntries.map((entry) => (
                <tr key={entry.id} data-expanded={expanded === entry.id} className={`group ${entry.isOverlap ? 'bg-warning-soft/60' : 'hover:bg-muted/30'}`}>
                  <td data-wide="" className="whitespace-nowrap px-3 py-2.5">
                    {entry.date}
                    <button type="button" className="float-right min-h-8 cursor-pointer rounded-md bg-accent-soft px-2 text-xs text-accent sm:hidden"
                      aria-expanded={expanded === entry.id} onClick={() => setExpanded(expanded === entry.id ? null : entry.id)}>
                      {expanded === entry.id ? 'Less' : 'Details'}
                    </button>
                    {entry.isOverlap ? <span className="ml-1.5 rounded-full bg-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-warning">Overlap</span> : null}
                  </td>
                  <td data-label="Cheque / reference" className="px-3 py-2.5">{entry.chequeNo || '—'}</td>
                  <td data-label="Bank" className="px-3 py-2.5">{entry.bankName || '—'}</td>
                  <td data-wide="" data-description="" className="max-w-64 whitespace-normal px-3 py-2.5 [overflow-wrap:anywhere]" title={entry.particulars}>{entry.particulars || '—'}</td>
                  <td data-label="Money out" className={`whitespace-nowrap px-3 py-2.5 tabular-nums ${entry.withdrawals > 0 ? 'text-danger' : 'text-muted-foreground'}`}>{formatStatementAmount(entry.withdrawals)}</td>
                  <td data-label="Money in" className={`whitespace-nowrap px-3 py-2.5 tabular-nums ${entry.deposits > 0 ? 'text-success' : 'text-muted-foreground'}`}>{formatStatementAmount(entry.deposits)}</td>
                  <td data-label="Direction" className="px-3 py-2.5">{entry.drCr}</td>
                  <td data-label="Balance" className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatStatementAmount(entry.balance)}</td>
                  <td data-label="Amount" className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatStatementAmount(entry.amount)}</td>
                  <td data-label="TDS" className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatStatementAmount(entry.tds)}</td>
                  <td data-label="Net amount" className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatStatementAmount(entry.netAmount)}</td>
                  {advanced && (
                    <td data-wide="" data-actions="" className="px-3 py-1.5">
                      <div className="flex items-center gap-1.5">
                        {!hidden && <PbEntryDialog accounts={accounts} entry={entry} defaultAccountId={selectedAccountId} />}
                        <EntryDeleteButton entry={entry} />
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-border bg-muted/50 font-semibold">
              <tr>
                <td colSpan={4} className="px-3 py-3">
                  Totals · {tableFilteredEntries.length} matching rows
                </td>
                <td data-label="Money out" className={`whitespace-nowrap px-3 py-3 tabular-nums ${filteredTotals.withdrawals > 0 ? 'text-danger' : ''}`}>{formatStatementAmount(filteredTotals.withdrawals)}</td>
                <td data-label="Money in" className={`whitespace-nowrap px-3 py-3 tabular-nums ${filteredTotals.deposits > 0 ? 'text-success' : ''}`}>{formatStatementAmount(filteredTotals.deposits)}</td>
                <td className="px-3 py-3 max-sm:hidden!">—</td>
                <td data-label="Latest balance" className="whitespace-nowrap px-3 py-3 tabular-nums">{latestBalance ? formatStatementAmount(latestBalance.balance) : '—'}</td>
                <td data-label="Amount" className="whitespace-nowrap px-3 py-3 tabular-nums">{formatStatementAmount(filteredTotals.amount)}</td>
                <td data-label="TDS" className="whitespace-nowrap px-3 py-3 tabular-nums">{formatStatementAmount(filteredTotals.tds)}</td>
                <td data-label="Net amount" className="whitespace-nowrap px-3 py-3 tabular-nums">{formatStatementAmount(filteredTotals.netAmount)}</td>
                {advanced && <td />}
              </tr>
              <tr>
                <td colSpan={4} className="px-3 py-2 text-muted-foreground">Net cash flow · deposits minus withdrawals</td>
                <td colSpan={2} className={`whitespace-nowrap px-3 py-2 tabular-nums ${filteredTotals.deposits - filteredTotals.withdrawals >= 0 ? 'text-success' : 'text-danger'}`}>
                  ₹{formatStatementAmount(filteredTotals.deposits - filteredTotals.withdrawals)}
                </td>
                <td colSpan={advanced ? 6 : 5} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {tableFilteredEntries.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sortedEntries.length)} of {sortedEntries.length}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" disabled={safePage <= 1} onClick={() => setCurrentPage(safePage - 1)}>
              Previous
            </Button>
            <span className="min-w-16 text-center text-xs tabular-nums">Page {safePage} of {totalPages}</span>
            <Button variant="secondary" size="sm" disabled={safePage >= totalPages} onClick={() => setCurrentPage(safePage + 1)}>
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function EntryDeleteButton({ entry }: { entry: PbEntryRecord }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    setError(null);
    startTransition(async () => {
      const result = await deletePbEntryAction(entry.id);
      if (result.ok) {
        setIsOpen(false);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`Delete entry${entry.particulars ? `: ${entry.particulars}` : ''}`}
        className="flex size-8 cursor-pointer items-center justify-center rounded-md border border-border bg-surface shadow-sm transition-colors hover:border-danger hover:text-danger hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Trash2 aria-hidden="true" className="size-4" />
      </button>
      {isOpen && (
        <Dialog open={isOpen} onClose={() => setIsOpen(false)} title="Delete entry?" description="This cannot be undone.">
          {error ? <Alert tone="error" scope="pb">{error}</Alert> : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} disabled={isPending}>
              {isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function SortableHeader({
  label,
  column,
  activeColumn,
  direction,
  onSort,
}: {
  label: string;
  column: SortKey;
  activeColumn: SortKey | null;
  direction: 'asc' | 'desc';
  onSort: (key: SortKey) => void;
}) {
  const active = activeColumn === column;
  const SortIcon = !active ? ArrowUpDown : direction === 'asc' ? ArrowUp : ArrowDown;

  return (
    <th
      scope="col"
      aria-sort={active ? direction === 'asc' ? 'ascending' : 'descending' : 'none'}
      className="whitespace-nowrap px-3 py-2.5 font-semibold"
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {label}
        <SortIcon aria-hidden="true" className="size-3.5" />
      </button>
    </th>
  );
}
