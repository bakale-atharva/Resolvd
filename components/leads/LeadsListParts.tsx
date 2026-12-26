import type { ReactNode } from "react";
import { StateFrame } from "@/components/datamatics/StateFrame";
import { GUTTER } from "@/components/datamatics/styles";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PaginationStatus =
  | "LoadingFirstPage"
  | "CanLoadMore"
  | "LoadingMore"
  | "Exhausted";

export function LeadsEmpty({
  hasActiveFilters,
  actions,
}: {
  hasActiveFilters: boolean;
  actions: ReactNode;
}) {
  return (
    <div className={cn("py-8", GUTTER)}>
      <StateFrame
        title={hasActiveFilters ? "No leads match these filters" : "No leads yet"}
        body={
          hasActiveFilters
            ? "Clear a filter or try a different search."
            : "Leads appear when visitors share their details in the chat widget. You can also add one yourself or import a CSV file."
        }
        action={actions}
      />
    </div>
  );
}

export function LeadsFooter({
  shown,
  paginationStatus,
  onLoadMore,
}: {
  shown: number;
  paginationStatus: PaginationStatus;
  onLoadMore: () => void;
}) {
  return (
    <div
      className={cn(
        "data flex min-h-14 items-center justify-between gap-4 text-[12px] text-muted-foreground",
        GUTTER,
      )}
    >
      <span>
        {shown} shown
        <span className="pointer-coarse:hidden"> · J / K to move, Enter to open</span>
      </span>
      {paginationStatus !== "Exhausted" && (
        <Button
          variant="outline"
          size="sm"
          onClick={onLoadMore}
          disabled={paginationStatus === "LoadingMore"}
          className="font-sans tracking-normal text-foreground"
        >
          {paginationStatus === "LoadingMore" ? "Loading more" : "Load more"}
        </Button>
      )}
    </div>
  );
}
