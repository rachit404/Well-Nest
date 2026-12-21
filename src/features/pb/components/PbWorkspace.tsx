'use client';

import { useEffect, useMemo, useRef, useState, useTransition, type DragEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  FileSpreadsheet,
  Files,
  Landmark,
  Search,
  UploadCloud,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SelectInput, TextInput } from '@/components/ui/form-controls';
import { ToastViewport } from '@/components/ui/toast';
import { PbAccountSettingsDialog } from '@/features/pb/components/PbAccountSettingsDialog';
import { PbEntryDialog } from '@/features/pb/components/PbEntryDialog';
import type { PbAccountRecord, PbEntryRecord, PbPdfPageDiagnostic } from '@/features/pb/types/pb.types';

type Props = {
  accounts: PbAccountRecord[];
  deletedAccounts: PbAccountRecord[];
  entries: PbEntryRecord[];
};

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

const pageSizeOptions = [10, 25, 50, 100];

function money(value: number): string {
  return new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

export function PbWorkspace({ accounts = [], deletedAccounts = [], entries = [] }: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const initializedAccount = useRef(accounts.length > 0);
  const [selectedAccount, setSelectedAccount] = useState(accounts[0]?.id ?? '');
  const [exportStartDate, setExportStartDate] = useState('');
  const [exportEndDate, setExportEndDate] = useState('');
  const [tableFromDate, setTableFromDate] = useState('');
  const [tableToDate, setTableToDate] = useState('');
  const [tableSearch, setTableSearch] = useState('');
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageWarning, setMessageWarning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const invalidDateRange = Boolean(tableFromDate && tableToDate && tableFromDate > tableToDate);
  const invalidExportDateRange = Boolean(exportStartDate && exportEndDate && exportStartDate > exportEndDate);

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
  const tableFilteredEntries = useMemo(
    () =>
      entries.filter(
        (entry) =>
          !invalidDateRange &&
          (!selectedAccount || entry.accountId === selectedAccount) &&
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
    [entries, selectedAccount, tableFromDate, tableToDate, tableSearch, invalidDateRange],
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

  const upload = (file: File | undefined) => {
    setMessage(null);
    setMessageWarning(false);
    setError(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') || file.size > 15 * 1024 * 1024) {
      setError('Choose a PDF file smaller than 15 MB.');
      return;
    }
    if (!selectedAccount) {
      setError('Select or add a bank account first.');
      return;
    }
    startTransition(async () => {
      try {
        const form = new FormData();
        form.set('file', file);
        form.set('accountId', selectedAccount);
        const response = await fetch('/api/pb/import', { method: 'POST', body: form });
        const result = await response.json() as
          | { ok: true; imported: number; skipped: number; overlaps: number; needsOcr: boolean; ocrUsed: boolean; partialPages: number[]; pageDiagnostics?: PbPdfPageDiagnostic[] }
          | { ok: false; error: string };
        if (!response.ok || !result.ok) {
          setError(result.ok ? 'The PDF could not be imported.' : result.error);
          return;
        }
        const noMappedRows = result.ocrUsed && result.imported === 0 && result.skipped === 0;
        const partialPagesMessage = result.partialPages.length > 0
          ? `Review unmapped pages: ${result.partialPages.map((pageNumber) => {
            const page = result.pageDiagnostics?.find((diagnostic) => diagnostic.pageNumber === pageNumber);
            return page
              ? `${pageNumber} (${page.dateCandidates} date matches, ${page.mappedRows} rows, ${page.ocrRows} OCR rows; ${page.headerColumns}/${page.layoutColumns} header/layout columns)`
              : String(pageNumber);
          }).join('; ')}. `
          : '';
        setMessage(noMappedRows
          ? `OCR completed, but no transaction rows could be mapped from ${file.name}. Check the scan quality or add entries manually.`
          : `${partialPagesMessage}${result.ocrUsed ? 'OCR completed. ' : ''}Imported ${result.imported} row${result.imported === 1 ? '' : 's'}; skipped ${result.skipped} repeated row${result.skipped === 1 ? '' : 's'}. ${result.overlaps} overlapping entr${result.overlaps === 1 ? 'y' : 'ies'} flagged.`);
        setMessageWarning(noMappedRows || result.partialPages.length > 0);
        router.refresh();
      } catch {
        setError('The upload failed. Check your connection and try again.');
      }
    });
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    upload(event.dataTransfer.files[0]);
  };

  const exportParams = new URLSearchParams();
  if (selectedAccount) exportParams.set('accountId', selectedAccount);
  if (exportStartDate) exportParams.set('startDate', exportStartDate);
  if (exportEndDate) exportParams.set('endDate', exportEndDate);

  const totalDeposits = accountEntries.reduce((total, entry) => total + entry.deposits, 0);
  const totalWithdrawals = accountEntries.reduce((total, entry) => total + entry.withdrawals, 0);
  const overlapCount = accountEntries.filter((entry) => entry.isOverlap).length;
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
  const selected = accounts.find((account) => account.id === selectedAccount);

  const updateSelectedAccount = (accountId: string) => {
    setSelectedAccount(accountId);
    setCurrentPage(1);
  };

  const sortBy = (key: SortKey) => {
    setCurrentPage(1);
    if (sortKey === key) setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc');
    else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5">
      <ToastViewport scope="pb" />
      <section className="grid gap-3 lg:grid-cols-[minmax(17rem,0.85fr)_minmax(0,2.15fr)]">
        <section className="relative grid min-h-36 grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Landmark aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0 pr-8">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Account details</p>
            {selected ? (
              <>
                <h2 className="mt-1 truncate text-base font-semibold leading-snug">{selected.accountName}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{selected.bankName}</p>
                {selected.accountNumber ? <p className="mt-1 text-xs text-muted-foreground">Ending in {selected.accountNumber.slice(-4)}</p> : null}
              </>
            ) : (
              <>
                <h2 className="mt-1 text-base font-semibold">All accounts</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {accounts.length} bank account{accounts.length === 1 ? '' : 's'} available
                </p>
              </>
            )}
          </div>
          <div className="absolute right-3 top-3 sm:right-4 sm:top-4">
            <PbAccountSettingsDialog
              accounts={accounts}
              deletedAccounts={deletedAccounts}
              selectedAccountId={selectedAccount}
              onAccountChange={updateSelectedAccount}
            />
          </div>
        </section>

        <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5" aria-labelledby="pb-export-heading">
          <div>
            <h2 id="pb-export-heading" className="text-base font-semibold">Export Data</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Choose a date range for the Excel export. These dates do not change the table view.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              FROM DATE
              <TextInput type="date" value={exportStartDate} onChange={(event) => setExportStartDate(event.target.value)} className="text-foreground" />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              TO DATE
              <TextInput type="date" value={exportEndDate} onChange={(event) => setExportEndDate(event.target.value)} className="text-foreground" />
            </label>
            <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end">
              <p className="text-xs text-muted-foreground">
                {selected ? `Exporting ${selected.accountName}` : 'Exporting all accounts'}
              </p>
              <a
                href={`/api/pb/export?${exportParams.toString()}`}
                download
                aria-disabled={invalidExportDateRange}
                tabIndex={invalidExportDateRange ? -1 : undefined}
                className={`inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3 text-xs font-medium hover:bg-muted ${invalidExportDateRange ? 'pointer-events-none opacity-50' : ''}`}
              >
                <FileSpreadsheet aria-hidden="true" className="size-4" />
                Export Excel
              </a>
            </div>
          </div>
          {invalidExportDateRange ? (
            <Alert tone="warning" scope="pb">Export start date must be on or before the end date.</Alert>
          ) : null}
        </section>
      </section>

      <section aria-label="Statement summary and PDF upload" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <SummaryCard icon={Files} label="Transactions" value={String(accountEntries.length)} />
        <SummaryCard icon={ArrowDownLeft} label="Deposits" value={`₹${money(totalDeposits)}`} positive />
        <SummaryCard icon={ArrowUpRight} label="Withdrawals" value={`₹${money(totalWithdrawals)}`} />
        <SummaryCard icon={Wallet} label="Net cash flow" value={`₹${money(totalDeposits - totalWithdrawals)}`} positive={totalDeposits >= totalWithdrawals} />
        <SummaryCard icon={Landmark} label="Overlapping entries" value={String(overlapCount)} warning={overlapCount > 0} />

        <div
          onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
          }}
          onDrop={handleDrop}
          className={`group flex min-h-28 flex-col justify-center gap-2 rounded-xl border border-dashed p-3 transition-colors ${dragging ? 'border-accent bg-accent-soft' : 'border-border bg-surface hover:border-accent/60 hover:bg-muted/40'}`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(event) => {
              upload(event.currentTarget.files?.[0]);
              event.currentTarget.value = '';
            }}
          />
          <div className="flex items-center gap-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <UploadCloud aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">Upload statement</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">PDF · up to 15 MB</p>
            </div>
          </div>
          <Button type="button" variant="secondary" size="sm" className="h-8 w-full" disabled={isPending || accounts.length === 0} onClick={() => inputRef.current?.click()}>
            {isPending ? 'Reading…' : 'Browse files'}
          </Button>
          {accounts.length === 0 ? <p className="text-center text-[11px] text-muted-foreground">Add an account first.</p> : null}
        </div>
      </section>

      {error ? <Alert tone="error" scope="pb">{error}</Alert> : null}
      {message ? <Alert tone={messageWarning ? 'warning' : 'success'} scope="pb">{message}</Alert> : null}

      <section aria-labelledby="pb-entries-heading" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="pb-entries-heading" className="text-base font-semibold tracking-tight">Statement entries</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Edit any row to correct a statement reading.</p>
          </div>
          {accounts.length > 0 ? <PbEntryDialog accounts={accounts} defaultAccountId={selectedAccount || undefined} /> : null}
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3 sm:p-4">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(14rem,1.5fr)_repeat(2,minmax(9rem,1fr))_minmax(9rem,0.8fr)]">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              SEARCH ENTRIES
              <span className="relative">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <TextInput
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
            {(tableSearch || tableFromDate || tableToDate) ? (
              <button
                type="button"
                className="text-xs font-medium text-accent hover:underline"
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
          </div>
        </div>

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
                  ? 'Add an account, upload a bank statement PDF, or enter your first transaction manually. Scanned PDFs use the local OCR service.'
                  : 'Adjust or clear the search and date filters to see matching statement entries.'}
              </p>
            </div>
            <div className="flex gap-2">
              {accounts.length === 0
                ? (
                  <PbAccountSettingsDialog
                    accounts={accounts}
                    deletedAccounts={deletedAccounts}
                    selectedAccountId={selectedAccount}
                    onAccountChange={updateSelectedAccount}
                  />
                )
                : <PbEntryDialog accounts={accounts} defaultAccountId={selectedAccount || undefined} />}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[92rem] text-left text-xs">
              <thead className="bg-muted/70 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <SortableHeader label="DATE" column="date" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                  <SortableHeader label="CHQUE NO." column="chequeNo" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                  <SortableHeader label="BANK NAME" column="bankName" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                  <SortableHeader label="PARTICULARS" column="particulars" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                  <SortableHeader label="WITHDRAWLS" column="withdrawals" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                  <SortableHeader label="DEPOSITS" column="deposits" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                  <SortableHeader label="DR/CR" column="drCr" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                  <SortableHeader label="BALANCE" column="balance" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                  <SortableHeader label="AMOUNT" column="amount" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                  <SortableHeader label="TDS" column="tds" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                  <SortableHeader label="Net Amt" column="netAmount" activeColumn={sortKey} direction={sortDirection} onSort={sortBy} />
                  <th scope="col" className="px-3 py-2.5 font-semibold" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageEntries.map((entry) => (
                  <tr key={entry.id} className={entry.isOverlap ? 'bg-warning-soft/60' : 'hover:bg-muted/30'}>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {entry.date}
                      {entry.isOverlap ? <span className="ml-1.5 rounded-full bg-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-warning">Overlap</span> : null}
                    </td>
                    <td className="px-3 py-2.5">{entry.chequeNo || '—'}</td>
                    <td className="px-3 py-2.5">{entry.bankName || '—'}</td>
                    <td className="max-w-64 truncate px-3 py-2.5" title={entry.particulars}>{entry.particulars || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{money(entry.withdrawals)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{money(entry.deposits)}</td>
                    <td className="px-3 py-2.5">{entry.drCr}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{money(entry.balance)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{money(entry.amount)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{money(entry.tds)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{money(entry.netAmount)}</td>
                    <td className="px-3 py-1.5"><PbEntryDialog accounts={accounts} entry={entry} defaultAccountId={selectedAccount} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-border bg-muted/50 font-semibold">
                <tr>
                  <td colSpan={4} className="px-3 py-3">
                    Totals · {tableFilteredEntries.length} matching rows
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums">{money(filteredTotals.withdrawals)}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums">{money(filteredTotals.deposits)}</td>
                  <td className="px-3 py-3">—</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums">{latestBalance ? money(latestBalance.balance) : '—'}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums">{money(filteredTotals.amount)}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums">{money(filteredTotals.tds)}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums">{money(filteredTotals.netAmount)}</td>
                  <td />
                </tr>
                <tr>
                  <td colSpan={4} className="px-3 py-2 text-muted-foreground">Net cash flow · deposits minus withdrawals</td>
                  <td colSpan={2} className="whitespace-nowrap px-3 py-2 tabular-nums">
                    ₹{money(filteredTotals.deposits - filteredTotals.withdrawals)}
                  </td>
                  <td colSpan={6} />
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
    </div>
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
        className="inline-flex items-center gap-1.5 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {label}
        <SortIcon aria-hidden="true" className="size-3.5" />
      </button>
    </th>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  positive = false,
  warning = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  positive?: boolean;
  warning?: boolean;
}) {
  return (
    <div className="flex min-h-28 min-w-0 items-center gap-3 rounded-xl border border-border bg-surface p-3 sm:p-4">
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${warning ? 'bg-warning-soft text-warning' : positive ? 'bg-success-soft text-success' : 'bg-muted text-muted-foreground'}`}>
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold tabular-nums sm:text-base">{value}</p>
      </div>
    </div>
  );
}
