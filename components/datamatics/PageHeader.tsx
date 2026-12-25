import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { GUTTER } from "./styles";

export function PageHeader({
  title,
  description,
  blockKey,
  meta,
  actions,
  signal,
}: {
  title: string;
  description?: ReactNode;
  blockKey?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  signal?: ReactNode;
}) {
  return (
    <header className="border-b border-rule pt-6 pb-6 @3xl/main:pt-8">
      <div className={GUTTER}>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="flex min-w-0 items-end gap-4">
            <h1 className="min-w-0 truncate pb-1 text-[36px] leading-[1.05] font-semibold tracking-[-0.04em] @md/main:text-[44px] @3xl/main:text-[64px]">
              {title}
            </h1>
            {blockKey && (
              <span className="inverted data mb-2.5 inline-flex h-6 shrink-0 items-center px-2 text-[12px] font-medium">
                {blockKey}
              </span>
            )}
          </div>
          {(meta || actions) && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pb-1.5">
              {meta && (
                <div className="data text-[11px] leading-5 tracking-[0.14em] text-muted-foreground uppercase @3xl/main:text-right">
                  {meta}
                </div>
              )}
              {actions && (
                <div className="flex flex-wrap items-center gap-2">
                  {actions}
                </div>
              )}
            </div>
          )}
        </div>
        {description && (
          <p className="mt-3 max-w-[72ch] text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {signal && <div className="mt-6">{signal}</div>}
    </header>
  );
}

/** Two columns: what this is on the left, its controls on the right. */
export function SettingsSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "grid gap-x-12 gap-y-5 border-b border-rule py-8 @3xl/main:grid-cols-[260px_minmax(0,1fr)]",
        GUTTER,
        className,
      )}
    >
      <div>
        <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          {title}
        </h2>
        {description && (
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
