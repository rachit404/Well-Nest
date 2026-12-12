import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/layout/page-header';

type ModulePlaceholderProps = {
  title: string;
  description: string;
  milestone: string;
};

export function ModulePlaceholder({ title, description, milestone }: ModulePlaceholderProps) {
  return (
    <div className="flex flex-col gap-10">
      <PageHeader title={title} description={description} />
      <Card className="flex flex-col gap-2">
        <p className="font-medium">Not built yet</p>
        <p className="text-sm text-muted-foreground">{milestone}</p>
      </Card>
    </div>
  );
}
