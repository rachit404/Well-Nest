'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField, SelectInput, TextInput } from '@/components/ui/form-controls';
import { FormField } from '@/components/ui/form-field';
import type { ActionResult } from '@/lib/actions/run-action';
import { itemInputSchema, type ItemFormValues } from '@/features/wardrobe/schemas/wardrobe.schema';
import {
  CLOTHING_CATEGORIES,
  CLOTHING_CATEGORY_LABELS,
  OCCASIONS,
  OCCASION_LABELS,
  SEASONS,
  SEASON_LABELS,
} from '@/features/wardrobe/types/wardrobe.types';

const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';

type ItemFormProps = {
  defaultValues: ItemFormValues;
  hasPhoto: boolean;
  submitLabel: string;
  onSubmit: (formData: FormData) => Promise<ActionResult>;
  onClose: () => void;
};

export function ItemForm({ defaultValues, hasPhoto, submitLabel, onSubmit, onClose }: ItemFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ItemFormValues>({
    resolver: zodResolver(itemInputSchema),
    defaultValues,
  });

  const submit = (form: HTMLFormElement) => {
    const formData = new FormData(form);
    setServerError(null);
    startTransition(async () => {
      const result = await onSubmit(formData);
      if (result.ok) {
        onClose();
      } else {
        setServerError(result.error);
      }
    });
  };

  return (
    <form
      onSubmit={(event) => {
        const form = event.currentTarget;
        void handleSubmit(() => submit(form))(event);
      }}
      noValidate
      encType="multipart/form-data"
      className="flex flex-col gap-4"
    >
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}

      <FormField id="item-name" label="Item" error={errors.name?.message}>
        <TextInput id="item-name" placeholder="Blue linen shirt" {...register('name')} />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="item-category" label="Category">
          <SelectInput id="item-category" {...register('category')}>
            {CLOTHING_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CLOTHING_CATEGORY_LABELS[category]}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField id="item-colour" label="Colour (optional)" error={errors.colour?.message}>
          <TextInput id="item-colour" {...register('colour')} />
        </FormField>

        <FormField id="item-brand" label="Brand (optional)" error={errors.brand?.message}>
          <TextInput id="item-brand" {...register('brand')} />
        </FormField>

        <FormField id="item-size" label="Size (optional)" error={errors.size?.message}>
          <TextInput id="item-size" {...register('size')} />
        </FormField>

        <FormField id="item-occasion" label="Occasion">
          <SelectInput id="item-occasion" {...register('occasion')}>
            <option value="">Any occasion</option>
            {OCCASIONS.map((occasion) => (
              <option key={occasion} value={occasion}>
                {OCCASION_LABELS[occasion]}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField id="item-season" label="Season">
          <SelectInput id="item-season" {...register('season')}>
            <option value="">Any season</option>
            {SEASONS.map((season) => (
              <option key={season} value={season}>
                {SEASON_LABELS[season]}
              </option>
            ))}
          </SelectInput>
        </FormField>
      </div>

      <FormField id="item-photo" label={hasPhoto ? 'Replace photo (optional)' : 'Photo (optional)'}>
        <input
          id="item-photo"
          name="photo"
          type="file"
          accept={PHOTO_TYPES}
          className="text-sm text-muted-foreground file:mr-3 file:rounded-md file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-foreground"
        />
        <p className="text-sm text-muted-foreground">JPEG, PNG or WebP, up to 5 MB.</p>
      </FormField>

      {hasPhoto ? <CheckboxField name="removePhoto" label="Remove the current photo" /> : null}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={isPending}>
          {isPending ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
