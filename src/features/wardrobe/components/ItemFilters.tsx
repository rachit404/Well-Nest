import Link from 'next/link';
import { Button, buttonClassName } from '@/components/ui/button';
import { SelectInput } from '@/components/ui/form-controls';
import { FormField } from '@/components/ui/form-field';
import type { ItemFilter, OutfitFilter } from '@/features/wardrobe/lib/filters';
import { CLOTHING_CATEGORIES, CLOTHING_CATEGORY_LABELS, OCCASIONS, OCCASION_LABELS, SEASONS, SEASON_LABELS } from '@/features/wardrobe/types/wardrobe.types';
import { TextInput } from '@/components/ui/form-controls';

type ItemFiltersProps = {
  filter: ItemFilter;
  outfitFilter: OutfitFilter;
  advanced: boolean;
};

export function ItemFilters({ filter, outfitFilter, advanced }: ItemFiltersProps) {
  return (
    <form method="get" className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
      <FormField id="item-search" label="Search items">
        <TextInput id="item-search" type="search" name="q" defaultValue={filter.query} placeholder="Name, brand or size" />
      </FormField>
      <FormField id="item-category-filter" label="Category">
        <SelectInput id="item-category-filter" name="category" defaultValue={filter.category}>
          <option value="all">All categories</option>
          {CLOTHING_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CLOTHING_CATEGORY_LABELS[category]}
            </option>
          ))}
        </SelectInput>
      </FormField>
      {advanced ? (
        <>
          <FormField id="item-colour-filter" label="Colour">
            <TextInput id="item-colour-filter" name="colour" defaultValue={filter.colour} placeholder="Any colour" />
          </FormField>
          <FormField id="item-occasion-filter" label="Occasion">
            <SelectInput id="item-occasion-filter" name="occasion" defaultValue={filter.occasion}>
              <option value="all">Any occasion</option>
              {OCCASIONS.map((occasion) => <option key={occasion} value={occasion}>{OCCASION_LABELS[occasion]}</option>)}
            </SelectInput>
          </FormField>
          <FormField id="item-season-filter" label="Season">
            <SelectInput id="item-season-filter" name="season" defaultValue={filter.season}>
              <option value="all">Any season</option>
              {SEASONS.map((season) => <option key={season} value={season}>{SEASON_LABELS[season]}</option>)}
            </SelectInput>
          </FormField>
          <FormField id="item-sort-filter" label="Sort items">
            <SelectInput id="item-sort-filter" name="sort" defaultValue={filter.sort}>
              <option value="name-asc">Name A-Z</option>
              <option value="name-desc">Name Z-A</option>
              <option value="category">Category</option>
            </SelectInput>
          </FormField>
          <FormField id="outfit-search" label="Search outfits">
            <TextInput id="outfit-search" name="outfitQ" type="search" defaultValue={outfitFilter.query} placeholder="Outfit or item name" />
          </FormField>
          <FormField id="outfit-occasion-filter" label="Outfit occasion">
            <SelectInput id="outfit-occasion-filter" name="outfitOccasion" defaultValue={outfitFilter.occasion}>
              <option value="all">Any occasion</option>
              {OCCASIONS.map((occasion) => <option key={occasion} value={occasion}>{OCCASION_LABELS[occasion]}</option>)}
            </SelectInput>
          </FormField>
        </>
      ) : null}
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
