'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Landmark } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { ToastViewport } from '@/components/ui/toast';
import { PbAccountSettingsDialog } from '@/features/pb/components/PbAccountSettingsDialog';
import { PbEntryTable } from '@/features/pb/components/PbEntryTable';
import { PbExportControls } from '@/features/pb/components/PbExportControls';
import { PbSummaryCards } from '@/features/pb/components/PbSummaryCards';
import { PbUploadZone, type PbUploadFile } from '@/features/pb/components/PbUploadZone';
import type { PbAccountRecord, PbEntryRecord, PbPdfPageDiagnostic } from '@/features/pb/types/pb.types';

type Props = {
  accounts: PbAccountRecord[];
  deletedAccounts: PbAccountRecord[];
  entries: PbEntryRecord[];
  /** Advanced mode unlocks the bulk-delete actions in the entries table. */
  advanced: boolean;
};

export function PbWorkspace({ accounts = [], deletedAccounts = [], entries = [], advanced }: Props) {
  const router = useRouter();
  const initializedAccount = useRef(accounts.length > 0);
  const [selectedAccount, setSelectedAccount] = useState(accounts[0]?.id ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const [messageWarning, setMessageWarning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedFiles, setUploadedFiles] = useState<PbUploadFile[]>([]);
  const [isPending, startTransition] = useTransition();
  const uploadId = useRef(0);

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

  const updateUploadStatus = (id: number, status: PbUploadFile['status']) => {
    setUploadedFiles((current) => current.map((file) => file.id === id ? { ...file, status } : file));
  };

  const upload = (files: File[]) => {
    setMessage(null);
    setMessageWarning(false);
    setError(null);
    if (files.length === 0) return;

    const queuedFiles = files.map((file) => ({
      file,
      id: ++uploadId.current,
    }));
    setUploadedFiles((current) => [
      ...current,
      ...queuedFiles.map(({ file, id }) => ({
        id,
        name: file.name,
        size: file.size,
        status: 'queued' as const,
      })),
    ].slice(-3));

    startTransition(async () => {
      const messages: string[] = [];
      const failures: string[] = [];
      let warning = false;
      let refresh = false;

      for (const { file, id } of queuedFiles) {
        if (!file.name.toLowerCase().endsWith('.pdf') || file.size > 15 * 1024 * 1024) {
          updateUploadStatus(id, 'failed');
          failures.push(`${file.name}: choose a PDF smaller than 15 MB.`);
          continue;
        }
        if (!selectedAccount) {
          updateUploadStatus(id, 'failed');
          failures.push('Select or add a bank account first.');
          continue;
        }

        updateUploadStatus(id, 'uploading');
        try {
          const form = new FormData();
          form.set('file', file);
          form.set('accountId', selectedAccount);
          const response = await fetch('/api/pb/import', { method: 'POST', body: form });
          const result = await response.json() as
            | { ok: true; imported: number; skipped: number; overlaps: number; needsOcr: boolean; ocrUsed: boolean; partialPages: number[]; pageDiagnostics?: PbPdfPageDiagnostic[] }
            | { ok: false; error: string };
          if (!response.ok || !result.ok) {
            updateUploadStatus(id, 'failed');
            failures.push(`${file.name}: ${result.ok ? 'the PDF could not be imported.' : result.error}`);
            continue;
          }

          updateUploadStatus(id, 'complete');
          refresh = true;
          const noMappedRows = result.ocrUsed && result.imported === 0 && result.skipped === 0;
          const partialPagesMessage = result.partialPages.length > 0
            ? `Review unmapped pages: ${result.partialPages.map((pageNumber) => {
              const page = result.pageDiagnostics?.find((diagnostic) => diagnostic.pageNumber === pageNumber);
              return page
                ? `${pageNumber} (${page.dateCandidates} date matches, ${page.mappedRows} rows, ${page.ocrRows} OCR rows; ${page.headerColumns}/${page.layoutColumns} header/layout columns)`
                : String(pageNumber);
            }).join('; ')}. `
            : '';
          messages.push(noMappedRows
            ? `OCR completed, but no transaction rows could be mapped from ${file.name}. Check the scan quality or add entries manually.`
            : `${file.name}: ${partialPagesMessage}${result.ocrUsed ? 'OCR completed. ' : ''}Imported ${result.imported} row${result.imported === 1 ? '' : 's'}; skipped ${result.skipped} repeated row${result.skipped === 1 ? '' : 's'}. ${result.overlaps} overlapping entr${result.overlaps === 1 ? 'y' : 'ies'} flagged.`);
          warning ||= noMappedRows || result.partialPages.length > 0;
        } catch {
          updateUploadStatus(id, 'failed');
          failures.push(`${file.name}: upload failed. Check your connection and try again.`);
        }
      }

      setMessage(messages.length > 0 ? messages.join(' ') : null);
      setMessageWarning(warning);
      setError(failures.length > 0 ? failures.join(' ') : null);
      if (refresh) router.refresh();
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5">
      <ToastViewport scope="pb" />
      <section className="grid gap-3 lg:grid-cols-[minmax(17rem,0.85fr)_minmax(0,2.15fr)]">
        <section className="flex min-h-36 flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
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

      <section aria-label="Statement summary and PDF upload" className="grid gap-3 lg:grid-cols-[minmax(0,2.1fr)_minmax(15rem,1fr)]">
        <PbSummaryCards entries={accountEntries} />
        <PbUploadZone accountsCount={accounts.length} isPending={isPending} files={uploadedFiles} onSelectFiles={upload} />
      </section>

      {error ? <Alert tone="error" scope="pb">{error}</Alert> : null}
      {message ? <Alert tone={messageWarning ? 'warning' : 'success'} scope="pb">{message}</Alert> : null}

      <PbEntryTable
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
