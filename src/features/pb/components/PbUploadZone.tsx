'use client';

import { useRef, useState, type DragEvent } from 'react';
import { UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Props = {
  accountsCount: number;
  isPending: boolean;
  onSelectFile: (file: File | undefined) => void;
};

/** Drag-and-drop / browse control for uploading a bank statement PDF. */
export function PbUploadZone({ accountsCount, isPending, onSelectFile }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    onSelectFile(event.dataTransfer.files[0]);
  };

  return (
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
          onSelectFile(event.currentTarget.files?.[0]);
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
      <Button type="button" variant="secondary" size="sm" className="h-8 w-full" disabled={isPending || accountsCount === 0} onClick={() => inputRef.current?.click()}>
        {isPending ? 'Reading…' : 'Browse files'}
      </Button>
      {accountsCount === 0 ? <p className="text-center text-[11px] text-muted-foreground">Add an account first.</p> : null}
    </div>
  );
}
