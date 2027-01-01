'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: 'default' | 'wide';
  busy?: boolean;
  children: ReactNode;
};

// Module-level so stacked dialogs keep the page locked until the last one closes.
let openDialogCount = 0;
let restoreScroll: (() => void) | undefined;

/**
 * Freezes document scrolling and compensates for the vanishing scrollbar, so the page
 * behind a modal cannot move and the layout does not jump. Returns a restore function.
 */
function lockPageScroll(): () => void {
  const { body, documentElement } = document;
  const scrollbarWidth = window.innerWidth - documentElement.clientWidth;
  const previousRootOverflow = documentElement.style.overflow;
  const previousBodyOverflow = body.style.overflow;
  const previousBodyPaddingRight = body.style.paddingRight;

  documentElement.style.overflow = 'hidden';
  body.style.overflow = 'hidden';
  if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;

  return () => {
    documentElement.style.overflow = previousRootOverflow;
    body.style.overflow = previousBodyOverflow;
    body.style.paddingRight = previousBodyPaddingRight;
  };
}

/** Native <dialog> gives focus trapping, Escape handling and the top layer for free. */
export function Dialog({ open, onClose, title, description, size = 'default', busy = false, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (openDialogCount++ === 0) restoreScroll = lockPageScroll();
    return () => {
      openDialogCount -= 1;
      if (openDialogCount === 0) {
        restoreScroll?.();
        restoreScroll = undefined;
      }
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-busy={busy}
      onCancel={event => { if (event.target === event.currentTarget && busy) event.preventDefault(); }}
      onClose={event => {
        // React propagates nested dialog close events to the parent review.
        if (event.target === event.currentTarget && open) onClose();
      }}
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) onClose();
      }}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      className={`m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl border-2 border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/40 ${
        size === 'wide' ? 'sm:w-[80vw] sm:max-w-none backdrop:backdrop-blur-sm' : 'max-w-2xl'
      }`}
    >
      <div className="relative flex flex-col gap-5 p-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          disabled={busy}
          className="absolute right-4 top-4 inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
        <header className="flex flex-col gap-1 pr-10">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight">
            {title}
          </h2>
          {description ? (
            <p id={descriptionId} className="text-sm text-muted-foreground">
              {description}
            </p>
          ) : null}
        </header>
        {children}
      </div>
    </dialog>
  );
}
