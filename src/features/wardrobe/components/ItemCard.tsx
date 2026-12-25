import { CalendarDays, Shirt, Store } from 'lucide-react';
import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { StatusBadge } from '@/components/ui/status-badge';
import { deleteItemAction } from '@/features/wardrobe/actions';
import { ItemDetailDialog } from '@/features/wardrobe/components/ItemDetailDialog';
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
        <ItemDetailDialog item={item} />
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
