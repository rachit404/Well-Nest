'use client';

import { useState, type DragEvent } from 'react';
import { Check, FileText, LoaderCircle, TriangleAlert, UploadCloud } from 'lucide-react';

export type PbUploadFile = {
  id: number;
  name: string;
  size: number;
  status: 'queued' | 'uploading' | 'complete' | 'failed';
};

function formatFileSize(size: number): string {
  return size >= 1024 * 1024
    ? `${(size / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1024))} KB`;
}

type Props = {
  accountsCount: number;
  isPending: boolean;
  files: PbUploadFile[];
  onSelectFiles: (files: File[]) => void;
};

/** Drag-and-drop / browse control for uploading a bank statement PDF. */
export function PbUploadZone({ accountsCount, isPending, files, onSelectFiles }: Props) {
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!isPending) onSelectFiles(Array.from(event.dataTransfer.files));
  };

  return (
    <div className="flex h-full min-h-40 flex-col gap-3 rounded-xl border border-border bg-surface p-3 shadow-sm">
      <label
        onDragEnter={(event) => {
          event.preventDefault();
          if (!isPending) setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={handleDrop}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        aria-label="PDF statement drop area"
        className={`group relative flex min-h-28 flex-1 flex-col items-center justify-center gap-2 rounded-lg p-3 text-center transition-all ${dragging ? 'bg-accent-soft' : 'bg-muted/20 hover:bg-muted/40'} ${isPending || accountsCount === 0 ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
      >
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          <rect
            x="0" y="0" width="100%" height="100%"
            rx="8" ry="8"
            fill="none"
            stroke="currentColor"
            strokeWidth={dragging || hovered ? 2 : 1.5}
            strokeDasharray="10 6"
            className={dragging || hovered ? 'text-accent' : 'text-border'}
          />
        </svg>
        <input
          type="file"
          accept="application/pdf,.pdf"
          multiple
          disabled={isPending || accountsCount === 0}
          className="hidden"
          onChange={(event) => {
            onSelectFiles(Array.from(event.currentTarget.files ?? []));
            event.currentTarget.value = '';
          }}
        />
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <UploadCloud aria-hidden="true" className="size-4" />
        </span>
        <div>
          <p className="text-xs font-semibold">Drag and drop PDF statements</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">or browse from your device · up to 15 MB each</p>
        </div>
        {accountsCount === 0 ? <p className="text-[11px] text-muted-foreground">Add an account first.</p> : null}
      </label>
      {files.length > 0 ? (
        <ul aria-label="Recent uploads" className="flex flex-col gap-1.5">
          {files.map((file) => (
            <li key={file.id} className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-muted/30 px-2.5 py-2">
              <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-medium">{file.name}</span>
                <span className="block text-[10px] text-muted-foreground">
                  {formatFileSize(file.size)} · {file.status === 'complete' ? 'Uploaded' : file.status === 'failed' ? 'Failed' : file.status === 'uploading' ? 'Processing' : 'Queued'}
                </span>
              </span>
              {file.status === 'complete' ? <Check aria-label="Upload complete" className="size-4 shrink-0 text-success" /> : null}
              {file.status === 'failed' ? <TriangleAlert aria-label="Upload failed" className="size-4 shrink-0 text-danger" /> : null}
              {file.status === 'queued' || file.status === 'uploading' ? (
                <LoaderCircle aria-label={file.status === 'queued' ? 'Queued' : 'Processing'} className={`size-4 shrink-0 text-accent ${file.status === 'uploading' ? 'animate-spin' : ''}`} />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
