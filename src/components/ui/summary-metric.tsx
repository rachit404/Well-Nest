import type { LucideIcon } from 'lucide-react';
import { cx } from '@/lib/utils/cx';

const TONE_STYLES = {
  default: { value: 'text-foreground', tile: 'bg-muted text-muted-foreground' },
  accent: { value: 'text-accent', tile: 'bg-accent-soft text-accent' },
  success: { value: 'text-success', tile: 'bg-success-soft text-success' },
  danger: { value: 'text-danger', tile: 'bg-danger-soft text-danger' },
  warning: { value: 'text-warning', tile: 'bg-warning-soft text-warning' },
  info: { value: 'text-info', tile: 'bg-info-soft text-info' },
  violet: { value: 'text-violet', tile: 'bg-violet-soft text-violet' },
} as const;

export type MetricTone = keyof typeof TONE_STYLES;

type SummaryMetricProps = {
  label: string;
  value: string;
  detail?: string;
  tone?: MetricTone;
  icon?: LucideIcon;
};

export function SummaryMetric({ label, value, detail, tone = 'default', icon: Icon }: SummaryMetricProps) {
  const styles = TONE_STYLES[tone];

  return (
    <div className="flex items-start gap-3">
      {Icon ? (
        <span
          aria-hidden="true"
          className={cx('flex size-10 shrink-0 items-center justify-center rounded-lg', styles.tile)}
        >
          <Icon className="size-5" />
        </span>
      ) : null}
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className={cx('text-2xl font-semibold tracking-tight tabular-nums', styles.value)}>{value}</p>
        {detail ? <p className="text-sm text-muted-foreground">{detail}</p> : null}
      </div>
    </div>
  );
}
