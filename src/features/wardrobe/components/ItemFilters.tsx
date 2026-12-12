import Link from 'next/link';
import { Button, buttonClassName } from '@/components/ui/button';
import { SelectInput } from '@/components/ui/form-controls';
import { FormField } from '@/components/ui/form-field';
import type { ItemFilter } from '@/features/wardrobe/lib/filters';
import { CLOTHING_CATEGORIES, CLOTHING_CATEGORY_LABELS } from '@/features/wardrobe/types/wardrobe.types';

type ItemFiltersProps = {
  filter: ItemFilter;
};

export function ItemFilters({ filter }: ItemFiltersProps) {
  return (
    <form method="get" className="flex flex-col gap-4 sm:flex-row sm:items-end">
      <FormField id="item-category-filter" label="Category">
        <SelectInput id="item-category-filter" name="category" defaultValue={filter}>
          <option value="all">All categories</option>
          {CLOTHING_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CLOTHING_CATEGORY_LABELS[category]}
            </option>
          ))}
        </SelectInput>
      </FormField>
      <div className="flex gap-2">
        <Button type="submit" variant="secondary">
          Apply
        </Button>
        <Link href="/wardrobe" className={buttonClassName({ variant: 'ghost' })}>
          Reset
        </Link>
      </div>
    </form>
  );
}
