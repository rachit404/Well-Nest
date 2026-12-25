'use client';

import { CalendarDays, ImageOff, Shirt, Store } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { Dialog } from '@/components/ui/dialog';
import { StatusBadge } from '@/components/ui/status-badge';
import { deleteItemAction } from '@/features/wardrobe/actions';
import { ItemDialog } from '@/features/wardrobe/components/ItemDialog';
import {
  CLOTHING_CATEGORY_LABELS,
  OCCASION_LABELS,
  SEASON_LABELS,
  type ClothingItemRecord,
} from '@/features/wardrobe/types/wardrobe.types';

type ItemDetailDialogProps = {
  item: ClothingItemRecord;
};

export function ItemDetailDialog({ item }: ItemDetailDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Inspect ${item.name}`}
        className="absolute inset-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
      >
        {item.photoKey ? (
          <Image
            src={`/api/wardrobe/photos/${item.photoKey}`}
            alt={`Photo of ${item.name}`}
            fill
            unoptimized
            sizes="(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 100vw"
            className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.03]"
          />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <ImageOff aria-hidden="true" className="size-6" />
            No photo
          </span>
        )}
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={item.name}
        description={CLOTHING_CATEGORY_LABELS[item.category]}
        size="wide"
      >
        <div className="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
            {item.photoKey ? (
              <Image
                src={`/api/wardrobe/photos/${item.photoKey}`}
                alt={`Full photo of ${item.name}`}
                fill
                unoptimized
                sizes="(min-width: 768px) 45vw, 90vw"
                className="object-contain"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
                <ImageOff aria-hidden="true" className="size-8" />
                No photo uploaded yet
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Category</dt>
                <dd className="mt-0.5 flex items-center gap-1.5 font-medium">
                  <Shirt aria-hidden="true" className="size-4 text-violet" />
                  {CLOTHING_CATEGORY_LABELS[item.category]}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Colour</dt>
                <dd className="mt-0.5 font-medium">{item.colour || 'Not set'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Brand</dt>
                <dd className="mt-0.5 font-medium">{item.brand || 'Not set'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Size</dt>
                <dd className="mt-0.5 font-medium">{item.size || 'Not set'}</dd>
              </div>
            </dl>

            {item.occasion || item.season ? (
              <div className="flex flex-wrap gap-2">
                {item.occasion ? (
                  <StatusBadge tone="violet" icon={Store}>
                    {OCCASION_LABELS[item.occasion]}
                  </StatusBadge>
                ) : null}
                {item.season ? (
                  <StatusBadge tone="info" icon={CalendarDays}>
                    {SEASON_LABELS[item.season]}
                  </StatusBadge>
                ) : null}
              </div>
            ) : null}

            <div className="mt-auto flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              <ItemDialog item={item} triggerLabel="Edit item" triggerVariant="secondary" />
              <DeleteRecordButton id={item.id} recordLabel={item.name} deleteAction={deleteItemAction} />
            </div>
          </div>
        </div>
      </Dialog>
    </>
  );
}
