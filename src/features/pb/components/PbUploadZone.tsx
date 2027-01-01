'use client';

import { useState, type DragEvent } from 'react';
import type { DevOcr } from '../lib/pb-review';
import { Check, FileText, LoaderCircle, TriangleAlert, FileSearch } from 'lucide-react';

export type PbUploadFile = {
  message?: string;
  sources?: string;
  id: number;
  name: string;
  size: number;
  status: 'queued' | 'reading' | 'complete' | 'failed' | 'cancelled';
};

function formatFileSize(size: number): string {
  return size >= 1024 * 1024
    ? `${(size / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1024))} KB`;
}

type Props = {
  devOcr?: DevOcr;
  isPending: boolean;
  files: PbUploadFile[];
  onSelectFiles: (files: File[]) => void;
};

/** Drag-and-drop / browse control for reading a bank statement. */
export function PbUploadZone({ isPending, files, onSelectFiles, devOcr }: Props) {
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
        data-activity="upload" aria-label="Statement file drop area"
        className={`group relative flex min-h-28 flex-1 flex-col items-center justify-center gap-2 rounded-lg p-3 text-center focus-within:ring-2 focus-within:ring-accent motion-safe:transition-colors ${dragging ? 'bg-accent-soft' : 'bg-muted/20 hover:bg-muted/40'} ${isPending ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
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
          id="pb-open"
          aria-keyshortcuts="Alt+Shift+O"
          type="file"
          accept=".pdf,.doc,.docx"
          multiple
          disabled={isPending}
          className="sr-only"
          onChange={(event) => {
            onSelectFiles(Array.from(event.currentTarget.files ?? []));
            event.currentTarget.value = '';
          }}
        />
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <FileSearch aria-hidden="true" className="size-4" />
        </span>
        <div>
          <p className="text-xs font-semibold">Drop a PDF, DOC or DOCX</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">or browse · up to 15 MB each</p>
          {devOcr && <p className="mt-2 text-xs text-accent">
            DEV · {{ auto: 'Docker → Tesseract.js', service: 'Docker only', tesseract: 'Tesseract.js only' }[devOcr.mode]} · {devOcr.force ? 'Force OCR' : 'Text first'}
          </p>}
          {devOcr && devOcr.mode !== 'tesseract' && <p className="mt-1 text-xs text-muted-foreground">
            OCR sends the full PDF to Docker through this local app.
          </p>}
        </div>
      </label>
      {files.length > 0 ? (
        <ul aria-label="Local files" className="flex flex-col gap-1.5">
          {files.map((file) => file.status === 'complete' ? (
            <li key={file.id} className="flex items-start gap-2 rounded-md bg-success-soft px-3 py-2 text-xs text-success">
              <Check aria-hidden="true" className="size-4 shrink-0" />
              <span className="min-w-0 break-words">{file.message}
                {devOcr && file.sources && <span className="block text-[11px] text-muted-foreground">{file.sources}</span>}
              </span>
            </li>
          ) : (
            <li key={file.id} className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-muted/30 px-2.5 py-2">
              <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-medium">{file.name}</span>
                <span className="block text-[10px] text-muted-foreground">
                  {formatFileSize(file.size)} · {file.status === 'failed' ? <span className="text-danger">{file.message}</span>
                    : file.status === 'cancelled' ? 'Cancelled' : file.status === 'reading' ? 'Processing' : 'Queued'}
                </span>
              </span>
              {file.status === 'failed' ? <TriangleAlert aria-label="Reading failed" className="size-4 shrink-0 text-danger" /> : null}
              {file.status === 'queued' || file.status === 'reading' ? (
                <LoaderCircle aria-label={file.status === 'queued' ? 'Queued' : 'Processing'} className={`size-4 shrink-0 text-accent ${file.status === 'reading' ? 'motion-safe:animate-spin' : ''}`} />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
