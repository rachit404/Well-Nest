import type { Metadata } from 'next';
import { ModulePlaceholder } from '@/components/layout/module-placeholder';

export const metadata: Metadata = { title: 'Settings' };

export default function SettingsPage() {
  return (
    <ModulePlaceholder
      title="Settings"
      description="Timezone, mode and account preferences."
      milestone="Arrives in Milestone 7."
    />
  );
}
