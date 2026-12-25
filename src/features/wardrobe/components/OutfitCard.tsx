import { Shirt } from 'lucide-react';
import Image from 'next/image';
import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { StatusBadge } from '@/components/ui/status-badge';
import { deleteOutfitAction } from '@/features/wardrobe/actions';
import { FavouriteOutfitButton } from '@/features/wardrobe/components/FavouriteOutfitButton';
import { OutfitDialog } from '@/features/wardrobe/components/OutfitDialog';
import { OCCASION_LABELS, type ClothingItemRecord, type OutfitRecord } from '@/features/wardrobe/types/wardrobe.types';

type OutfitCardProps = {
  outfit: OutfitRecord;
  includedItems: Pick<ClothingItemRecord, 'id' | 'name' | 'photoKey'>[];
  items: { id: string; name: string }[];
};

export function OutfitCard({ outfit, includedItems, items }: OutfitCardProps) {
  return (
    <li className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium">{outfit.name}</h3>
            {outfit.occasion ? <StatusBadge>{OCCASION_LABELS[outfit.occasion]}</StatusBadge> : null}
          </div>
          {includedItems.length > 0 ? (
            <div className="flex flex-wrap gap-2" aria-label={`Items in ${outfit.name}`}>
              {includedItems.map((item) => (
                <span
                  key={item.id}
                  title={item.name}
                  className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted"
                >
                  {item.photoKey ? (
                    <Image
                      src={`/api/wardrobe/photos/${item.photoKey}`}
                      alt={item.name}
                      fill
                      unoptimized
                      sizes="48px"
                      className="object-cover"
                    />
                  ) : (
                    <Shirt aria-hidden="true" className="size-4 text-muted-foreground" />
                  )}
                </span>
              ))}
            </div>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {includedItems.length > 0 ? includedItems.map((item) => item.name).join(', ') : 'No items'}
          </p>
        </div>
        <FavouriteOutfitButton outfitId={outfit.id} outfitName={outfit.name} isFavourite={outfit.favourite} />
      </div>
      <div className="flex justify-end gap-2">
        <OutfitDialog outfit={outfit} items={items} />
        <DeleteRecordButton id={outfit.id} recordLabel={outfit.name} deleteAction={deleteOutfitAction} />
      </div>
    </li>
  );
}
