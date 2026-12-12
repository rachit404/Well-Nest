type ProgressBarProps = {
  label: string;
  valuePaise: number;
  maxPaise: number;
};

export function ProgressBar({ label, valuePaise, maxPaise }: ProgressBarProps) {
  const percent = maxPaise > 0 ? Math.min(100, Math.round((valuePaise * 100) / maxPaise)) : 0;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
    </div>
  );
}
