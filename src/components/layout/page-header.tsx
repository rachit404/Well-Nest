import { useId, type ReactNode } from 'react';

type PageHeaderProps = {
  title: string;
  description?: string;
  descriptionMode?: 'visible' | 'hover';
  actions?: ReactNode;
};

export function PageHeader({ title, description, descriptionMode = 'visible', actions }: PageHeaderProps) {
  const descriptionId = useId();
  const showDescriptionOnHover = descriptionMode === 'hover' && Boolean(description);

  return (
    <header className="flex flex-col gap-3 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1.5">
        {showDescriptionOnHover ? (
          <div className="group relative w-fit">
            <h1
              tabIndex={0}
              aria-describedby={descriptionId}
              className="text-2xl font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {title}
            </h1>
            <p
              id={descriptionId}
              role="tooltip"
              className="pointer-events-none absolute left-0 top-full z-50 mt-2 w-max max-w-[min(90vw,32rem)] rounded-lg border border-border bg-surface p-3 text-sm font-normal text-muted-foreground opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
            >
              {description}
            </p>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
          </>
        )}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
