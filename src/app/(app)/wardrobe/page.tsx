import type { Metadata } from 'next';
import { ModulePlaceholder } from '@/components/layout/module-placeholder';

export const metadata: Metadata = { title: 'Wardrobe' };

export default function WardrobePage() {
  return (
    <ModulePlaceholder
      title="Wardrobe"
      description="Clothing photos, filters and manual outfits."
      milestone="Arrives in Milestone 6."
    />
  );
}
