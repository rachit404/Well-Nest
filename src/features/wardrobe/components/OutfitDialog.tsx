'use client';

import { ActionDialog } from '@/components/ui/action-dialog';
import type { OutfitRecord } from '@/features/wardrobe/types/wardrobe.types';
import { OutfitForm } from '@/features/wardrobe/components/OutfitForm';

type OutfitDialogProps = {
  items: { id: string; name: string }[];
  outfit: OutfitRecord;
};

export function OutfitDialog({ items, outfit }: OutfitDialogProps) {
  return (
    <ActionDialog triggerLabel="Edit outfit" triggerVariant="ghost" title="Edit outfit" description="Update the outfit name, occasion, or included items.">
      {(close) => <OutfitForm items={items} outfit={outfit} onClose={close} />}
    </ActionDialog>
  );
}
