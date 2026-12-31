'use client';

import { useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { TextInput } from '@/components/ui/form-controls';

type Props = {
  selectedAccountId: string;
  selectedAccountName?: string;
};

/** Excel export card; owns its own date-range state, independent of the table filters. */
export function PbExportControls({ selectedAccountId, selectedAccountName }: Props) {
  const [exportStartDate, setExportStartDate] = useState('');
  const [exportEndDate, setExportEndDate] = useState('');
  const invalidExportDateRange = Boolean(exportStartDate && exportEndDate && exportStartDate > exportEndDate);

  const exportParams = new URLSearchParams();
  if (selectedAccountId) exportParams.set('accountId', selectedAccountId);
  if (exportStartDate) exportParams.set('startDate', exportStartDate);
  if (exportEndDate) exportParams.set('endDate', exportEndDate);

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5" aria-labelledby="pb-export-heading">
      <div>
        <h2 id="pb-export-heading" className="text-base font-semibold">Export saved entries</h2>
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
            {selectedAccountName ? `Exporting ${selectedAccountName}` : 'Exporting all accounts'}
          </p>
          <div className="flex gap-2">
            <a
              href={`/api/pb/export?${exportParams.toString()}`}
              download
              aria-disabled={invalidExportDateRange}
              tabIndex={invalidExportDateRange ? -1 : undefined}
              className={`inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3 text-xs font-medium hover:bg-muted ${invalidExportDateRange ? 'pointer-events-none opacity-50' : ''}`}
            >
              <FileSpreadsheet aria-hidden="true" className="size-4" />
              Excel
            </a>
            <a
              href={`/api/pb/export?${exportParams.toString()}&format=csv`}
              download
              aria-disabled={invalidExportDateRange}
              tabIndex={invalidExportDateRange ? -1 : undefined}
              className={`inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3 text-xs font-medium hover:bg-muted ${invalidExportDateRange ? 'pointer-events-none opacity-50' : ''}`}
            >
              <FileText aria-hidden="true" className="size-4" />
              CSV
            </a>
          </div>
        </div>
      </div>
      {invalidExportDateRange ? (
        <Alert tone="warning" scope="pb">Export start date must be on or before the end date.</Alert>
      ) : null}
    </section>
  );
}
