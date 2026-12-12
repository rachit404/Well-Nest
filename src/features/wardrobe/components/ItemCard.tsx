import Image from 'next/image';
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
    <li className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface">
      <div className="relative aspect-square bg-background">
        {item.photoKey ? (
          <Image
            src={`/api/wardrobe/photos/${item.photoKey}`}
            alt={`Photo of ${item.name}`}
            fill
            unoptimized
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No photo</div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <h3 className="font-medium">{item.name}</h3>
          <p className="text-sm text-muted-foreground">
            {CLOTHING_CATEGORY_LABELS[item.category]}
            {item.colour ? ` · ${item.colour}` : ''}
          </p>
        </div>

        {item.occasion || item.season ? (
          <div className="flex flex-wrap gap-2">
            {item.occasion ? <StatusBadge>{OCCASION_LABELS[item.occasion]}</StatusBadge> : null}
            {item.season ? <StatusBadge>{SEASON_LABELS[item.season]}</StatusBadge> : null}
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
