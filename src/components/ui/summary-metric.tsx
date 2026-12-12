import { cx } from '@/lib/utils/cx';

type SummaryMetricProps = {
  label: string;
  value: string;
  detail?: string;
  tone?: 'default' | 'danger';
};

export function SummaryMetric({ label, value, detail, tone = 'default' }: SummaryMetricProps) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cx('text-2xl font-semibold tracking-tight tabular-nums', tone === 'danger' && 'text-danger')}>
        {value}
      </p>
      {detail ? <p className="text-sm text-muted-foreground">{detail}</p> : null}
    </div>
  );
}
