'use client';

import { ActionDialog } from '@/components/ui/action-dialog';
import type { ButtonVariant } from '@/components/ui/button';
import { createItemAction, updateItemAction } from '@/features/wardrobe/actions';
import { ItemForm } from '@/features/wardrobe/components/ItemForm';
import { emptyItemFormValues, toItemFormValues } from '@/features/wardrobe/lib/form-values';
import type { ClothingItemRecord } from '@/features/wardrobe/types/wardrobe.types';

type ItemDialogProps = {
  item?: ClothingItemRecord;
  triggerLabel: string;
  triggerVariant?: ButtonVariant;
};

export function ItemDialog({ item, triggerLabel, triggerVariant }: ItemDialogProps) {
  const isEditing = item !== undefined;

  return (
    <ActionDialog
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
      title={isEditing ? 'Edit item' : 'Add item'}
      description="Add a photo if you have one. Photos are kept on disk while the database is not connected."
    >
      {(close) => (
        <ItemForm
          defaultValues={item ? toItemFormValues(item) : emptyItemFormValues()}
          hasPhoto={Boolean(item?.photoKey)}
          submitLabel={isEditing ? 'Save changes' : 'Add item'}
          onSubmit={(formData) => (item ? updateItemAction(item.id, formData) : createItemAction(formData))}
          onClose={close}
        />
      )}
    </ActionDialog>
  );
}
