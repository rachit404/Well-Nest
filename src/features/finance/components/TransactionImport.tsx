'use client';

import { useState, useTransition, type ChangeEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  deleteTransactionImportAction,
  importTransactionCsvAction,
  previewTransactionFileAction,
} from '@/features/finance/actions';
import type { TransactionCsvPreview } from '@/features/finance/services/finance.service';
import { DeleteRecordButton } from '@/components/records/delete-record-button';

type TransactionImportProps = {
  history: {
    id: string;
    fileName: string;
    importedAt: Date;
    rowsImported: number;
    rowsSkipped: number;
    duplicatesSkipped: number;
  }[];
};

function isErrorResult(result: { ok: boolean; error?: string }): result is { ok: false; error: string } {
  return !result.ok && 'error' in result;
}

export function TransactionImport({ history }: TransactionImportProps) {
  const [fileName, setFileName] = useState('');
  const [csvText, setCsvText] = useState('');
  const [preview, setPreview] = useState<TransactionCsvPreview[] | null>(null);
  const [selectedLines, setSelectedLines] = useState<number[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    setError(null);
    setMessage(null);
    setPreview(null);
    setSelectedLines([]);
    setFileName('');
    setCsvText('');
    if (!file) return;
    const lowerName = file.name.toLocaleLowerCase();
    if ((!lowerName.endsWith('.csv') && !lowerName.endsWith('.xlsx')) || file.size > 500_000) {
      setError('Choose a .csv or .xlsx file smaller than 500 KB.');
      return;
    }

    const formData = new FormData();
    formData.set('file', file);
    startTransition(async () => {
      const result = await previewTransactionFileAction(formData);
      if (isErrorResult(result)) {
        setError(result.error);
        return;
      }
      if ('rows' in result) {
        setFileName(result.fileName);
        setCsvText(result.csvText);
        setPreview(result.rows);
        setSelectedLines(
          result.rows.filter((row) => row.valid && !row.duplicate).map((row) => row.line),
        );
      }
    });
  };

  const toggleLine = (line: number) => {
    setSelectedLines((current) =>
      current.includes(line) ? current.filter((value) => value !== line) : [...current, line],
    );
  };

  const importRows = () => {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await importTransactionCsvAction(fileName, csvText, selectedLines);
      if (isErrorResult(result)) {
        setError(result.error);
        return;
      }
      if ('rowsImported' in result) {
        setMessage(`Imported ${result.rowsImported} row${result.rowsImported === 1 ? '' : 's'}; skipped ${result.rowsSkipped}.`);
        setPreview(null);
        setSelectedLines([]);
        setCsvText('');
        setFileName('');
      }
    });
  };

  const selectedCount = selectedLines.length;
  const duplicateCount = preview?.filter((row) => row.duplicate).length ?? 0;
  const invalidCount = preview?.filter((row) => !row.valid).length ?? 0;

  return (
    <section aria-labelledby="import-heading" className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
      <div>
        <h2 id="import-heading" className="font-semibold">Import transactions</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Accepts CSV or XLSX (first sheet). Required columns: date, type, amount, category, account. Optional:
          paymentMethod, description, destinationAccount. Dates use YYYY-MM-DD; account names must match your accounts.
          Limit: 500 KB and 1,000 transaction rows.
        </p>
      </div>

      <label className="flex flex-col gap-2 text-sm font-medium">
        Choose CSV or XLSX file
        <input
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={chooseFile}
          disabled={isPending}
          className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2 file:text-sm file:font-medium file:text-foreground"
        />
      </label>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}
      {isPending && !preview ? <p role="status" className="text-sm text-muted-foreground">Checking rows…</p> : null}

      {preview ? (
        <div className="flex flex-col gap-3">
          <p role="status" className="text-sm text-muted-foreground">
            {selectedCount} selected · {duplicateCount} likely duplicate
            {duplicateCount === 1 ? '' : 's'} · {invalidCount} invalid
          </p>
          <ul className="flex flex-col gap-2 lg:hidden">
            {preview.slice(0, 100).map((row) => (
              <li key={row.line} className="rounded-md border border-border p-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <label className="inline-flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={selectedLines.includes(row.line)}
                      disabled={!row.valid || isPending}
                      onChange={() => toggleLine(row.line)}
                      aria-label={`Include row ${row.line}`}
                      className="size-4 accent-accent"
                    />
                    Row {row.line}
                  </label>
                  <StatusBadge tone={!row.valid ? 'danger' : row.duplicate ? 'warning' : 'success'}>
                    {!row.valid ? 'Invalid' : row.duplicate ? 'Duplicate' : 'Ready'}
                  </StatusBadge>
                </div>
                <p className="mt-1 font-medium">{row.type} · {row.category || '—'} · ₹{row.amount || '—'}</p>
                <p className="text-muted-foreground">{row.date || '—'} · {row.account || '—'}</p>
                <p className="mt-1 break-words">{row.description || 'No description'}</p>
                {!row.valid && row.error ? <p className="mt-1 break-words text-xs text-danger">{row.error}</p> : null}
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-md border border-border lg:block">
            <table className="w-full min-w-[46rem] text-left text-sm">
              <caption className="sr-only">Transaction import preview</caption>
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Use</th>
                  <th scope="col" className="px-3 py-2 font-medium">Row</th>
                  <th scope="col" className="px-3 py-2 font-medium">Date</th>
                  <th scope="col" className="px-3 py-2 font-medium">Type / category</th>
                  <th scope="col" className="px-3 py-2 font-medium">Account</th>
                  <th scope="col" className="px-3 py-2 font-medium">Status / details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {preview.slice(0, 100).map((row) => (
                  <tr key={row.line}>
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={selectedLines.includes(row.line)}
                        disabled={!row.valid || isPending}
                        onChange={() => toggleLine(row.line)}
                        aria-label={`Include row ${row.line}`}
                        className="size-4 accent-accent"
                      />
                    </td>
                    <td className="px-3 py-2">{row.line}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{row.date || '—'}</td>
                    <td className="px-3 py-2">{row.type} · {row.category || '—'} · ₹{row.amount || '—'}</td>
                    <td className="px-3 py-2">{row.account || '—'}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone={!row.valid ? 'danger' : row.duplicate ? 'warning' : 'success'}>
                          {!row.valid ? 'Invalid' : row.duplicate ? 'Duplicate' : 'Ready'}
                        </StatusBadge>
                        <span>{row.description}</span>
                      </div>
                      {!row.valid && row.error ? (
                        <span className="mt-0.5 block text-xs text-danger">{row.error}</span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.length > 100 ? (
            <p className="text-xs text-muted-foreground">Showing the first 100 of {preview.length} rows. All rows are checked before import.</p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">Likely duplicates are unchecked by default. Review and toggle any valid row before importing.</p>
            <Button type="button" variant="primary" disabled={isPending || selectedCount === 0} onClick={importRows}>
              {isPending ? 'Importing…' : `Import ${selectedCount} row${selectedCount === 1 ? '' : 's'}`}
            </Button>
          </div>
        </div>
      ) : null}

      {history.length > 0 ? (
        <div className="border-t border-border pt-4">
          <h3 className="text-sm font-medium">Recent imports</h3>
          <ul className="mt-2 flex flex-col divide-y divide-border text-sm">
            {history.slice(0, 5).map((record) => (
              <li key={record.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{record.fileName}</span>
                <span className="text-muted-foreground">
                  {record.rowsImported} imported · {record.rowsSkipped} skipped ({record.duplicatesSkipped} likely duplicates) ·{' '}
                  {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(record.importedAt)}
                </span>
                <DeleteRecordButton
                  id={record.id}
                  recordLabel={`import ${record.fileName}`}
                  deleteAction={deleteTransactionImportAction}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
