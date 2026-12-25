import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { requireUser } from '@/lib/auth/session';
import { ItemCard } from '@/features/wardrobe/components/ItemCard';
import { ItemDialog } from '@/features/wardrobe/components/ItemDialog';
import { ItemFilters } from '@/features/wardrobe/components/ItemFilters';
import { OutfitCard } from '@/features/wardrobe/components/OutfitCard';
import { OutfitForm } from '@/features/wardrobe/components/OutfitForm';
import { OutfitSuggester } from '@/features/wardrobe/components/OutfitSuggester';
import { EMPTY_ITEM_FILTER, parseItemFilter, parseOutfitFilter } from '@/features/wardrobe/lib/filters';
import { listItems, listOutfits } from '@/features/wardrobe/services/wardrobe.service';
import { getDisplayPreferences } from '@/lib/preferences/display';

export const metadata: Metadata = {
  title: 'Wardrobe',
};

type WardrobePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function WardrobePage({ searchParams }: WardrobePageProps) {
  const user = await requireUser();
  const params = await searchParams;
  const { mode } = await getDisplayPreferences();
  const filter = parseItemFilter(params);
  const outfitFilter = parseOutfitFilter(params);

  const [items, allItems, outfits] = await Promise.all([
    listItems(user.id, filter),
    listItems(user.id, EMPTY_ITEM_FILTER),
    listOutfits(user.id, outfitFilter),
  ]);
  const itemById = new Map(allItems.map((item) => [item.id, item]));

  return (
    <div className="flex flex-col gap-12">
      <PageHeader
        title="Wardrobe"
        description="Clothing photos, filters and manual outfits."
        actions={<ItemDialog triggerLabel="Add item" triggerVariant="primary" />}
      />

      <section aria-labelledby="items-heading" className="flex flex-col gap-6">
        <h2 id="items-heading" className="text-xl font-medium">
          Items
        </h2>
        <ItemFilters filter={filter} outfitFilter={outfitFilter} advanced={mode === 'advanced'} />
        {items.length === 0 ? (
          <EmptyState title="No items here" description="Add an item, or change the category filter." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Clothing items">
            {items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </ul>
        )}
      </section>

      <section id="outfits" aria-labelledby="outfits-heading" className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h2 id="outfits-heading" className="text-xl font-medium">
            Outfits
          </h2>
          <p className="text-muted-foreground">Combine items you already own into outfits you can reuse.</p>
        </div>
        {allItems.length === 0 ? (
          <EmptyState title="Add items first" description="An outfit needs at least one item from your wardrobe." />
        ) : (
          <>
            <OutfitSuggester items={allItems} />
            <OutfitForm items={allItems.map((item) => ({ id: item.id, name: item.name }))} />
          </>
        )}
        {outfits.length === 0 ? (
          <EmptyState title="No outfits yet" description="Saved outfits appear here." />
        ) : (
          <ul className="flex flex-col gap-3" aria-label="Saved outfits">
            {outfits.map((outfit) => (
              <OutfitCard
                key={outfit.id}
                outfit={outfit}
                includedItems={outfit.itemIds
                  .map((id) => itemById.get(id))
                  .filter((item): item is NonNullable<typeof item> => Boolean(item))
                  .map(({ id, name, photoKey }) => ({ id, name, photoKey }))}
                items={allItems.map((item) => ({ id: item.id, name: item.name }))}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
