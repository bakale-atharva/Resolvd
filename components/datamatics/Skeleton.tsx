import { cn } from "@/lib/utils";
import { TABLE, TABLE_ROW } from "./styles";

export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("block h-3 animate-pulse bg-muted", className)}
    />
  );
}

/** Placeholder rows; pass the same grid classes the real rows use. */
export function SkeletonRows({
  rows = 8,
  columns,
  className,
}: {
  rows?: number;
  columns: string[];
  className: string;
}) {
  return (
    <div role="status" aria-label="Loading" className={TABLE}>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className={cn(TABLE_ROW, className)}>
          {columns.map((width, column) => (
            <Skeleton key={column} className={width} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Stands in for a page whose layout is a header and settings sections. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="p-3 @3xl/main:p-6">
      <Skeleton className="mt-2 h-9 w-56 @3xl/main:h-14" />
      <Skeleton className="mt-6 w-80 max-w-full" />
      <div className="mt-10 grid gap-12 border-t border-rule pt-8 @3xl/main:grid-cols-[260px_minmax(0,1fr)]">
        <Skeleton className="h-5 w-32" />
        <div className="space-y-4">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-2/3" />
        </div>
      </div>
    </div>
  );
}

/** Three bars for work in progress inside a control or a pending reply. */
export function PendingBars({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-flex h-3 items-center gap-[3px]", className)}
    >
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="h-full w-[2px] animate-pulse bg-current"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}
