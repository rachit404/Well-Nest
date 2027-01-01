'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { checkStatements, findMatches, type LocalRow } from '../lib/pb-checks';
import { PbReviewFooter } from './PbReviewFooter';
import { ToastViewport, useToastContext } from '@/components/ui/toast';
import { pbExcelFilename } from '../lib/pb-filename';
import { PbCorrectionDialog } from './PbCorrectionDialog';
import { FileSpreadsheet } from 'lucide-react';
import { mappingLabels } from '../lib/pb-templates';
import { PbInsights } from './PbInsights';
import { PbSummaryCards } from './PbSummaryCards';
import type { PbEntryRecord, PbAccountRecord } from '../types/pb.types';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/ui/form-controls';
import { PbPrint, usePbAmounts } from './PbDisplay';
import { categories, readStatement, suggestCategory, summarizeRows, type DevOcr } from '../lib/pb-review';
import { PbUploadZone, type PbUploadFile } from './PbUploadZone';

const pageSize = 50;

export function PbLocalReview({ advanced, savedEntries, devOcr, accounts, accountId, onAccountChange, onSaved }: {
  advanced: boolean; savedEntries: PbEntryRecord[]; devOcr?: DevOcr;
  accounts: PbAccountRecord[]; accountId: string; onAccountChange: (id: string) => void; onSaved: () => void;
}) {
  const router = useRouter();
  const { show } = useToastContext();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [batchId, setBatchId] = useState('');
  const { hidden, money } = usePbAmounts();
  const [showSaved, setShowSaved] = useState(false);
  const [rows, setRows] = useState<LocalRow[]>([]);
  const [editing, setEditing] = useState<LocalRow | null>(null);
  const [history, setHistory] = useState<{ index: number; original: LocalRow }[]>([]);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const included = useMemo(() => rows.filter(row => !row.excluded), [rows]);
  const duplicates = useMemo(() => findMatches(included, accountId ? savedEntries : []), [included, savedEntries, accountId]);
  const issues = useMemo(() => checkStatements(rows, duplicates), [rows, duplicates]);
  const pending = rows.length > 0;
  useEffect(() => {
    if (!pending) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function navigate(event: MouseEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
          event.button !== 0 || !(event.target instanceof Element)) return;
      const link = event.target.closest('a');
      if (!link || link.download || link.hasAttribute('download') || link.target === '_blank' ||
          link.pathname === location.pathname || link.pathname.startsWith('/api/')) return;
      if (!window.confirm('Leave PassBook and discard your unsaved review?')) event.preventDefault();
    }
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', navigate, true);
    };
  }, [pending]);
  const mappings = useMemo(() => {
    const files = new Map<number, LocalRow>();
    if (advanced) for (const row of rows) {
      if (!files.has(row.fileId) || row.layout) files.set(row.fileId, row);
    }
    return [...files.values()];
  }, [rows, advanced]);
  const excluded = rows.filter(row => row.excluded).length;

  function changeRow(original: LocalRow, updated: LocalRow) {
    const index = rows.indexOf(original);
    setHistory(list => [...list, { index, original }]);
    setRows(list => list.with(index, updated));
    setEditing(null);
  }

  function undo() {
    const last = history.at(-1);
    if (!last) return;
    setRows(list => list.with(last.index, last.original));
    setHistory(list => list.slice(0, -1));
  }
  const [files, setFiles] = useState<PbUploadFile[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const mounted = useRef(true);
  const active = useRef<AbortController | null>(null);
  const [unlock, setUnlock] = useState<{
    name: string; retry: boolean; resolve: (value: string | null) => void;
  } | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      active.current?.abort();
    };
  }, []);
  const [progress, setProgress] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [group, setGroup] = useState('');
  const [page, setPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const busy = !!progress || exporting || saving;

  function clearDraft() {
    setOpen(false);
    setRows([]);
    setHistory([]);
    setFiles([]);
    setWarnings([]);
    setBatchId('');
    setShowSaved(true);
    resetFilters();
  }

  function saved(ids: Set<string>) {
    if (ids.size === included.length) {
      clearDraft();
      show({ id: 'pb-save', scope: 'pb', tone: 'success',
        message: `${ids.size} ${ids.size === 1 ? 'entry' : 'entries'} saved to ${accounts.find(item => item.id === accountId)?.accountName}.` });
      requestAnimationFrame(() => document.getElementById('pb-entries-heading')?.scrollIntoView({ block: 'center' }));
    } else {
      setRows(current => current.filter(row => !ids.has(row.rowId!)));
      setHistory([]);
      resetFilters();
    }
    onSaved();
  }

  function resetFilters() {
    setOnlyIssues(false);
    setSearch('');
    setFrom('');
    setTo('');
    setGroup('');
    setPage(0);
  }

  async function read(filesToRead: File[]) {
    if (active.current || !filesToRead.length) return;
    if (!batchId) setBatchId(crypto.randomUUID());
    let added = false;
    const queue = filesToRead.map(({ name, size }, index) => ({
      id: files.length + index, name, size, status: 'queued' as const,
    }));
    setFiles(current => [...current, ...queue]);
    for (const [index, file] of filesToRead.entries()) {
      if (!mounted.current) break;
      const id = queue[index]!.id;
      function status(status: PbUploadFile['status'], sources?: string, message?: string) {
        setFiles(current => current.map(item => item.id === id ? { ...item, status, sources, message } : item));
      }
      if ([...files, ...queue.slice(0, index)].some(item =>
        item.status !== 'failed' && item.status !== 'cancelled' && item.name === file.name && item.size === file.size)) {
        setWarnings(current => [...current, file.name + ' — another file has the same name and size. Compare the entries before saving.']);
      }
      const controller = new AbortController();
      active.current = controller;
      status('reading');
      setProgress('Opening statement…');
      try {
        const result = await readStatement(file, (n, total, scan) =>
          setProgress(scan === 'Docker OCR' ? 'Docker OCR · scanning PDF…'
            : (scan ? scan + ' · page ' : 'Reading page ') + n + ' of ' + total), {
          devOcr,
          signal: controller.signal,
          password: retry => new Promise(resolve => setUnlock({ name: file.name, retry, resolve })),
        });
        controller.signal.throwIfAborted();
        if (result.notes.length) setWarnings(current => [...current, ...result.notes.map(note => file.name + ' — ' + note)]);
        if (!result.rows.length) throw new Error('No transactions found. Check the layout or choose a text-based statement.');
        if (result.emptyPages.length) {
          setWarnings(current => [...current, file.name + ' — no rows detected on pages ' + result.emptyPages.join(', ')]);
        }
        const imported = result.rows.map(row => ({ ...row, rowId: crypto.randomUUID(), fileId: id, category: suggestCategory(row) }));
        setRows(current => [...current, ...imported]);
        setShowSaved(false);
        added = true;
        const pages = result.pageCount;
        const message = file.name + (pages ? ` · ${pages} ${pages === 1 ? 'page' : 'pages'}` : '') + ' read from upload.';
        status('complete', result.sources, message);
        show({ scope: 'pb', tone: 'success', id: 'pb-read-' + id,
          message: <span className="break-words text-success">{message}</span> });
      } catch (error) {
        if (controller.signal.aborted) {
          status('cancelled');
          continue;
        }
        const reason = error instanceof Error && error.name === 'PasswordException' ? 'Choose an unlocked PDF.'
          : error instanceof Error && /^(Choose |No transactions)/.test(error.message) ? error.message
          : 'Could not read this file. Try an unlocked, text-based statement.';
        show({ scope: 'pb', tone: 'error', id: 'pb-read-' + id, message: file.name + ' — ' + reason });
        status('failed', undefined, reason);
      }
    }
    active.current = null;
    setProgress('');
    if (added) {
      resetFilters();
      setOpen(true);
    }
  }

  const matches = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter(row => !row.excluded && (!onlyIssues || issues.has(row)) && (!from || row.date >= from) && (!to || row.date <= to) &&
      [row.particulars, row.chequeNo, row.sourceFileName, row.bankName].join(' ').toLowerCase().includes(query));
  }, [rows, search, from, to, onlyIssues, issues]);
  const summary = useMemo(() => summarizeRows(matches), [matches]);
  const { groups } = summary;
  const visible = useMemo(() => advanced && group
    ? matches.filter(row => row.drCr + ' · ' + row.category === group) : matches, [matches, advanced, group]);
  const { incoming, outgoing, net } = useMemo(() => visible === matches
    ? summary : summarizeRows(visible), [visible, matches, summary]);
  const filename = useMemo(() => pbExcelFilename(visible), [visible]);
  const current = Math.min(page, Math.max(0, Math.ceil(visible.length / pageSize) - 1));

  async function download() {
    setExporting(true);
    try {
      const [{ pbWorkbook }, xlsx] = await Promise.all([import('../lib/pb-export'), import('xlsx')]);
      xlsx.writeFile(pbWorkbook(visible).workbook, filename);
    } catch {
      setWarnings(list => [...list, 'Excel export failed. Please try again.']);
    } finally {
      setExporting(false);
    }
  }

  const alerts = warnings.length > 0 && <div role="alert" className="rounded-xl bg-warning-soft p-3 text-sm break-words text-warning">
    {warnings.map((warning, i) => <p key={i}>{warning}</p>)}
  </div>;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {!open && <ToastViewport scope="pb" />}
      <section aria-label="Statement summary and local import" className="grid gap-3 lg:grid-cols-[minmax(0,2.1fr)_minmax(15rem,1fr)]">
        <PbSummaryCards entries={rows.length && !showSaved ? visible : savedEntries}
          source={rows.length ? (
            <select className="mt-1 rounded-md border border-border bg-surface px-2 py-1 text-xs"
              aria-label="Cash flow source" value={showSaved ? 'saved' : 'local'}
              onChange={e => setShowSaved(e.target.value === 'saved')}>
              <option value="local">Local review</option>
              <option value="saved">Saved entries</option>
            </select>
          ) : null} />
        <div className="flex min-w-0 flex-col gap-2">
          <PbUploadZone isPending={busy} files={files} onSelectFiles={read} devOcr={devOcr} />
          {files.length > 0 && <div className="flex flex-wrap items-center justify-end gap-2">
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => {
              if (!pending || window.confirm('Discard this review and all unsaved changes?')) clearDraft();
            }}>Clear local files</Button>
            {pending && <Button id="pb-reopen" data-activity="review.open" disabled={busy} onClick={() => setOpen(true)}>
              Review upload ({included.length})
            </Button>}
          </div>}
        </div>
      </section>
      {progress && <div className="flex items-center gap-3">
        <span role="status" className="text-sm text-accent">{progress}</span>
        <Button size="sm" variant="secondary" onClick={() => active.current?.abort()}>Cancel file</Button>
      </div>}
      {unlock && <Dialog open title="Unlock PDF" description={unlock.name}
        onClose={() => { unlock.resolve(null); active.current?.abort(); setUnlock(null); }}>
        <form className="grid gap-3" onSubmit={event => {
          event.preventDefault();
          const field = event.currentTarget.elements.namedItem('password') as HTMLInputElement;
          unlock.resolve(field.value);
          field.value = '';
          setUnlock(null);
        }}>
          {unlock.retry && <p role="alert" className="text-sm text-danger">Incorrect password. Try again.</p>}
          <label className="text-sm">PDF password
            <TextInput name="password" type="password" autoComplete="off" required />
          </label>
          <p className="text-xs text-muted-foreground">Used only to open this PDF on your device.</p>
          <Button type="submit">Unlock</Button>
        </form>
      </Dialog>}
      {!open && alerts}
      {pending && open && <Dialog open busy={saving} size="wide" title="Local review" onClose={() => {
        if (saving) return;
        setOpen(false);
        requestAnimationFrame(() => document.getElementById('pb-reopen')?.focus());
      }}>
        <ToastViewport scope="pb" inline />
        {alerts}
        {editing && <PbCorrectionDialog row={editing} onClose={() => setEditing(null)}
          onSave={updated => changeRow(editing, updated)} />}
        <section inert={saving} className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold" aria-live="polite">{visible.length} of {rows.length} transactions</p>
            <p className="text-xs text-muted-foreground">Print and Excel include filtered matches. Close to continue reviewing later on this page.</p>
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <div className="flex flex-wrap gap-2">
              <PbPrint source="local" rows={visible} />
              <Button variant="secondary" disabled={busy || !visible.length} data-activity="review.export" onClick={download}><FileSpreadsheet size={16} />
              {exporting ? 'Preparing…' : 'Download Excel'}</Button>
            </div>
            {!!visible.length && <span className="text-xs text-muted-foreground">{filename}</span>}
          </div>
        </div>
        {advanced && <details className="rounded-xl border border-border p-3 text-xs">
          <summary className="cursor-pointer font-medium text-accent">Column mapping · {mappings.length} {mappings.length === 1 ? 'file' : 'files'}</summary>
          {mappings.map(row => <div key={row.fileId} className="mt-3 border-t border-border pt-2">
            <p className="break-all font-medium">{row.sourceFileName} · {row.layout ? row.layout.name + ' layout' : 'General extraction'}</p>
            {row.layout ? <dl className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {[...row.layout.labels].map(([key, heading]) =>
                <div key={key} className="rounded-lg bg-muted/50 p-2">
                  <dt className="text-muted-foreground">{heading}</dt>
                  <dd className="mt-0.5 font-medium">{mappingLabels[key]}</dd>
                </div>)}
            </dl> : <p className="mt-1 text-muted-foreground">No bank template matched. Check dates, amounts and direction against the original.</p>}
          </div>)}
        </details>}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Button size="sm" variant={onlyIssues ? 'primary' : 'secondary'} aria-pressed={onlyIssues}
            onClick={() => { setOnlyIssues(!onlyIssues); setPage(0); setGroup(''); }}>
            {onlyIssues ? 'Show all rows' : 'Needs review (' + issues.size + ')'}
          </Button>
          {excluded > 0 && <span>{excluded} excluded from totals and export</span>}
          {history.length > 0 && <Button size="sm" variant="secondary" onClick={undo}>Undo last change</Button>}
          {onlyIssues && <span>Export includes only matching flagged rows.</span>}
        </div>
        <div className="grid grid-cols-2 items-end gap-2 lg:grid-cols-[1fr_auto_auto_auto]">
          <TextInput id="pb-search-local" className="col-span-2 lg:col-span-1" type="search" aria-label="Search transactions"
            placeholder="Search descriptions, cheques or files" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
          <label className="min-w-0 text-xs">From<TextInput type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(0); }} /></label>
          <label className="min-w-0 text-xs">To<TextInput type="date" value={to} onChange={e => { setTo(e.target.value); setPage(0); }} /></label>
          <Button variant="ghost" onClick={resetFilters}>Reset filters</Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {([['Money in', incoming, 'text-success'], ['Money out', outgoing, 'text-danger'], ['Net flow', net, 'text-foreground']] as const)
            .map(([label, value, color]) => <div key={label} className="rounded-xl bg-muted/40 px-4 py-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={'text-lg font-semibold tabular-nums ' + color}>₹{money(value)}</p>
            </div>)}
        </div>
        {advanced && <div>
          <h3 className="text-sm font-semibold">Cash flow by category</h3>
          <p className="mb-2 text-xs text-muted-foreground">Select a bar to filter. Edit suggested categories below for this session only.</p>
          <div className="grid gap-2 md:grid-cols-2">
            {groups.map(([key, amount]) => <button key={key} aria-pressed={group === key}
              onClick={() => { setGroup(group === key ? '' : key); setPage(0); }}
              className="cursor-pointer rounded-lg border border-border p-2 text-xs hover:bg-muted aria-pressed:border-accent aria-pressed:bg-accent-soft motion-safe:transition-colors">
              <span className="flex justify-between"><span>{key.replace('CR ·', 'In ·').replace('DR ·', 'Out ·')}</span>₹{money(amount / 100)}</span>
              <span className="mt-2 block h-1.5 rounded bg-muted">
                <span className={'block h-full rounded motion-safe:transition-[width] motion-safe:duration-300 ' + (key.startsWith('CR') ? 'bg-success' : 'bg-danger')}
                  style={{ width: hidden ? '0%' : (amount * 100 / (groups[0]?.[1] || 1)) + '%' }} />
              </span>
            </button>)}
          </div>
        </div>}
        {advanced && <PbInsights rows={visible} source="Local" />}
        {!visible.length ? <p role="status">{from && to && from > to ? 'Start date must be on or before end date.' : 'No matches. Reset filters or undo exclusions to restore rows.'}</p> :
          <div className="pb-transactions pb-local overflow-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm tabular-nums">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>{['Date', 'Description', ...(advanced ? ['Category'] : []), 'Money out', 'Money in', 'Balance', 'Actions'].map(label =>
                  <th key={label} className="p-3 whitespace-nowrap [&:nth-last-child(-n+4)]:text-right">{label}</th>)}</tr>
              </thead>
              <tbody key={current} className="animate-rise">
                {visible.slice(current * pageSize, (current + 1) * pageSize).map((row, i) =>
                  <tr key={row.rowId ?? i} className="border-t border-border hover:bg-muted/30 motion-safe:transition-colors">
                    <td data-wide="" className="p-3 whitespace-nowrap">{row.date}
                      {advanced && row.valueDate && <p className="text-xs text-muted-foreground">Value {row.valueDate}</p>}
                    </td>
                    <td data-wide="" data-description="" className="min-w-48 p-3 break-words">{row.particulars}
                      {issues.get(row)?.map(issue => <p key={issue} className="text-xs font-medium text-danger">{hidden && issue.startsWith('Expected balance') ? 'Balance mismatch' : issue}</p>)}
                      {duplicates.has(row) && <details className="mt-1 text-xs">
                        <summary className="cursor-pointer text-accent">Compare match</summary>
                        <div className="mt-1 grid gap-2 sm:grid-cols-2">
                          {[row, duplicates.get(row)!].map((item, index) => <div key={index} className="rounded-lg bg-muted p-2">
                            <strong>{'fileId' in item ? `File ${item.fileId + 1} · p. ${item.sourcePage ?? '—'}` : 'Saved entry'}</strong>
                            <p>{item.date} · {item.particulars} · {item.chequeNo || 'No reference'}</p>
                            <p>{item.drCr} {money(item.amount)} · Balance {money(item.balance)}</p>
                          </div>)}
                        </div>
                      </details>}
                      <p className="max-w-64 truncate text-xs text-muted-foreground" title={row.sourceFileName ?? ''}> {row.sourcePage ? 'p. ' + row.sourcePage + ' · ' : ''}{row.sourceFileName}</p>
                    </td>
                    {advanced && <td data-wide="" data-label="Category" className="min-w-44 p-3">
                      <select className="h-9 w-full rounded-md border border-border bg-surface px-2 text-sm" aria-label={'Category for ' + row.particulars} value={row.category} onChange={e => {
                        const category = e.target.value;
                        changeRow(row, { ...row, category });
                        setGroup('');
                      }}>{categories.map(name => <option key={name}>{name}</option>)}</select>
                    </td>}
                    <td data-label="Money out" className="p-3 text-right text-danger">{row.withdrawals ? money(row.withdrawals) : '—'}</td>
                    <td data-label="Money in" className="p-3 text-right text-success">{row.deposits ? money(row.deposits) : '—'}</td>
                    <td data-wide="" data-label="Balance" className="p-3 text-right">{row.missingBalance ? '—' : money(row.balance)}</td>
                    <td data-wide="" data-actions="" className="p-3 text-right whitespace-nowrap">
                      <Button disabled={hidden} title={hidden ? 'Show amounts to edit' : undefined} size="sm" variant="ghost" aria-label={'Edit ' + row.particulars} onClick={() => setEditing(row)}>Edit</Button>
                      <Button size="sm" variant="ghost" aria-label={'Exclude ' + row.particulars}
                        onClick={() => changeRow(row, { ...row, excluded: true })}>Exclude</Button>
                    </td>
                  </tr>)}
              </tbody>
            </table>
          </div>}
        {visible.length > pageSize && <div className="flex items-center justify-end gap-3 text-xs">
          <Button size="sm" variant="secondary" disabled={!current} onClick={() => setPage(current - 1)}>Previous</Button>
          Page {current + 1} of {Math.ceil(visible.length / pageSize)}
          <Button size="sm" variant="secondary" disabled={(current + 1) * pageSize >= visible.length} onClick={() => setPage(current + 1)}>Next</Button>
        </div>}
        </section>
        <PbReviewFooter key={accountId} accounts={accounts} accountId={accountId} onAccountChange={onAccountChange}
          rows={included} batchId={batchId} issues={issues.size} matches={duplicates.size}
          saving={saving} setSaving={setSaving} onSaved={saved} onConflict={() => router.refresh()} />
      </Dialog>}
    </div>
  );
}
