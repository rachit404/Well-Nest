import { CalendarDays, ImageOff, Shirt, Store } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { StatusBadge } from '@/components/ui/status-badge';
import { deleteItemAction } from '@/features/wardrobe/actions';
import { ItemDialog } from '@/features/wardrobe/components/ItemDialog';
import {
  CLOTHING_CATEGORY_LABELS,
  OCCASION_LABELS,
  SEASON_LABELS,
  type ClothingItemRecord,
} from '@/features/wardrobe/types/wardrobe.types';

type ItemCardProps = {
  item: ClothingItemRecord;
};

export function ItemCard({ item }: ItemCardProps) {
  const details = [item.brand, item.size ? `Size ${item.size}` : ''].filter(Boolean).join(' · ');

  return (
    <li className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-[border-color,box-shadow] duration-200 hover:border-violet/50 hover:shadow-md">
      <div className="relative aspect-square bg-muted">
        {item.photoKey ? (
          <Link
            href={`/api/wardrobe/photos/${item.photoKey}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open full-size photo of ${item.name}`}
            className="absolute inset-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
          >
            <Image
              src={`/api/wardrobe/photos/${item.photoKey}`}
              alt={`Photo of ${item.name}`}
              fill
              unoptimized
              sizes="(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 100vw"
              className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.03]"
            />
          </Link>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <ImageOff aria-hidden="true" className="size-6" />
            No photo
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <h3 className="font-medium">{item.name}</h3>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Shirt aria-hidden="true" className="size-4 text-violet" />
            {CLOTHING_CATEGORY_LABELS[item.category]}
            {item.colour ? ` · ${item.colour}` : ''}
          </p>
        </div>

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

        <p className="text-sm text-muted-foreground">{details || 'No brand or size'}</p>

        <div className="mt-auto flex justify-end gap-2 pt-2">
          <ItemDialog item={item} triggerLabel="Edit" triggerVariant="ghost" />
          <DeleteRecordButton id={item.id} recordLabel={item.name} deleteAction={deleteItemAction} />
        </div>
      </div>
    </li>
  );
}
