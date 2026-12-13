import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { StatusBadge } from '@/components/ui/status-badge';
import { deleteOutfitAction } from '@/features/wardrobe/actions';
import { FavouriteOutfitButton } from '@/features/wardrobe/components/FavouriteOutfitButton';
import { OutfitDialog } from '@/features/wardrobe/components/OutfitDialog';
import { OCCASION_LABELS, type OutfitRecord } from '@/features/wardrobe/types/wardrobe.types';

type OutfitCardProps = {
  outfit: OutfitRecord;
  itemNames: string[];
  items: { id: string; name: string }[];
};

export function OutfitCard({ outfit, itemNames, items }: OutfitCardProps) {
  return (
    <li className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium">{outfit.name}</h3>
            {outfit.occasion ? <StatusBadge>{OCCASION_LABELS[outfit.occasion]}</StatusBadge> : null}
          </div>
          <p className="text-sm text-muted-foreground">{itemNames.length > 0 ? itemNames.join(', ') : 'No items'}</p>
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
