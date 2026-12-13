'use client';

import { useState, useTransition, type ChangeEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  deleteTransactionImportAction,
  importTransactionCsvAction,
  previewTransactionCsvAction,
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
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const chooseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    setError(null);
    setMessage(null);
    setPreview(null);
    setFileName('');
    setCsvText('');
    if (!file) return;
    if (!file.name.toLocaleLowerCase().endsWith('.csv') || file.size > 500_000) {
      setError('Choose a CSV file smaller than 500 KB.');
      return;
    }

    let text: string;
    try {
      text = await file.text();
    } catch {
      setError('The selected file could not be read.');
      return;
    }
    setFileName(file.name);
    setCsvText(text);
    startTransition(async () => {
      const result = await previewTransactionCsvAction(text);
      if (isErrorResult(result)) {
        setError(result.error);
        return;
      }
      if ('rows' in result) setPreview(result.rows);
    });
  };

  const importRows = () => {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await importTransactionCsvAction(fileName, csvText);
      if (isErrorResult(result)) {
        setError(result.error);
        return;
      }
      if ('rowsImported' in result) {
        setMessage(`Imported ${result.rowsImported} row${result.rowsImported === 1 ? '' : 's'}; skipped ${result.rowsSkipped}.`);
        setPreview(null);
        setCsvText('');
        setFileName('');
      }
    });
  };

  const importableCount = preview?.filter((row) => row.valid && !row.duplicate).length ?? 0;

  return (
    <section aria-labelledby="import-heading" className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
      <div>
        <h2 id="import-heading" className="font-semibold">Import transactions</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          CSV columns: date, type, amount, category, account. Optional: paymentMethod, description, destinationAccount.
          Dates use YYYY-MM-DD; account names must match your accounts. Limit: 500 KB and 1,000 transaction rows.
        </p>
      </div>

      <label className="flex flex-col gap-2 text-sm font-medium">
        Choose CSV file
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={chooseFile}
          disabled={isPending}
          className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2 file:text-sm file:font-medium file:text-foreground"
        />
      </label>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}
      {isPending && !preview ? <p role="status" className="text-sm text-muted-foreground">Checking CSV rows…</p> : null}

      {preview ? (
        <div className="flex flex-col gap-3">
          <p role="status" className="text-sm text-muted-foreground">
            {importableCount} ready · {preview.filter((row) => row.duplicate).length} likely duplicate
            {preview.filter((row) => row.duplicate).length === 1 ? '' : 's'} · {preview.filter((row) => !row.valid).length} invalid
          </p>
          <ul className="flex flex-col gap-2 lg:hidden">
            {preview.slice(0, 100).map((row) => (
              <li key={row.line} className="rounded-md border border-border p-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-medium">Row {row.line}</span>
                  <span className="shrink-0 text-muted-foreground">{row.date || '—'}</span>
                </div>
                <p className="mt-1 font-medium">{row.type} · {row.category || '—'}</p>
                <p className="text-muted-foreground">₹{row.amount || '—'} · {row.account || '—'}</p>
                <p className="mt-1 break-words">{row.description || 'No description'}</p>
                <p className="mt-1 break-words text-xs text-muted-foreground">
                  {!row.valid ? row.error : row.duplicate ? 'Likely duplicate; will be skipped' : 'Ready'}
                </p>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-md border border-border lg:block">
            <table className="w-full min-w-[42rem] text-left text-sm">
              <caption className="sr-only">Transaction CSV preview</caption>
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Row</th>
                  <th scope="col" className="px-3 py-2 font-medium">Date</th>
                  <th scope="col" className="px-3 py-2 font-medium">Type / category</th>
                  <th scope="col" className="px-3 py-2 font-medium">Account</th>
                  <th scope="col" className="px-3 py-2 font-medium">Description / result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {preview.slice(0, 100).map((row) => (
                  <tr key={row.line}>
                    <td className="px-3 py-2">{row.line}</td>
                    <td className="px-3 py-2">{row.date || '—'}</td>
                    <td className="px-3 py-2">{row.type} · {row.category || '—'} · ₹{row.amount || '—'}</td>
                    <td className="px-3 py-2">{row.account || '—'}</td>
                    <td className="px-3 py-2">
                      <span>{row.description}</span>
                      <span className="block text-xs text-muted-foreground">
                        {!row.valid ? row.error : row.duplicate ? 'Likely duplicate; will be skipped' : 'Ready'}
                      </span>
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
            <p className="text-xs text-muted-foreground">Likely duplicates are skipped automatically. Invalid rows are not imported.</p>
            <Button type="button" variant="primary" disabled={isPending || importableCount === 0} onClick={importRows}>
              {isPending ? 'Importing…' : `Import ${importableCount} row${importableCount === 1 ? '' : 's'}`}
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
