import type { Metadata } from 'next';
import { ModulePlaceholder } from '@/components/layout/module-placeholder';

export const metadata: Metadata = { title: 'Tasks' };

export default function TasksPage() {
  return (
    <ModulePlaceholder
      title="Tasks"
      description="One-time tasks in card and list views."
      milestone="Arrives in Milestone 5."
    />
  );
}
