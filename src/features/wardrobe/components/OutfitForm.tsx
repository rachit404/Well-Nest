'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField, SelectInput, TextInput } from '@/components/ui/form-controls';
import { FormField } from '@/components/ui/form-field';
import { createOutfitAction } from '@/features/wardrobe/actions';
import { updateOutfitAction } from '@/features/wardrobe/actions';
import { OCCASIONS, OCCASION_LABELS } from '@/features/wardrobe/types/wardrobe.types';
import type { OutfitRecord } from '@/features/wardrobe/types/wardrobe.types';

type OutfitFormProps = {
  items: { id: string; name: string }[];
  outfit?: OutfitRecord;
  onClose?: () => void;
};

export function OutfitForm({ items, outfit, onClose }: OutfitFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setServerError(null);
    startTransition(async () => {
      const result = outfit
        ? await updateOutfitAction(outfit.id, formData)
        : await createOutfitAction(formData);
      if (result.ok) {
        if (outfit) onClose?.();
        else form.reset();
      } else {
        setServerError(result.error);
      }
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="outfit-name" label="Outfit name">
          <TextInput id="outfit-name" name="name" defaultValue={outfit?.name ?? ''} placeholder="Client meeting" required />
        </FormField>

        <FormField id="outfit-occasion" label="Occasion">
          <SelectInput id="outfit-occasion" name="occasion" defaultValue={outfit?.occasion ?? ''}>
            <option value="">Any occasion</option>
            {OCCASIONS.map((occasion) => (
              <option key={occasion} value={occasion}>
                {OCCASION_LABELS[occasion]}
              </option>
            ))}
          </SelectInput>
        </FormField>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Items</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {items.map((item) => (
            <CheckboxField
              key={item.id}
              name="itemIds"
              value={item.id}
              label={item.name}
              defaultChecked={outfit?.itemIds.includes(item.id) ?? false}
            />
          ))}
        </div>
      </fieldset>

      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={isPending || items.length === 0}>
          {isPending ? 'Saving...' : outfit ? 'Save changes' : 'Save outfit'}
        </Button>
      </div>
    </form>
  );
}
