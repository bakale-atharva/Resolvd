"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { formatDay } from "@/components/datamatics/format";
import { SignalFlash } from "@/components/datamatics/SignalFlash";
import { SkeletonRows } from "@/components/datamatics/Skeleton";
import { StateFrame } from "@/components/datamatics/StateFrame";
import {
  GUTTER,
  ROW_ACTION,
  ROW_MUTED,
  TABLE,
  TABLE_HEAD,
  TABLE_ROW,
} from "@/components/datamatics/styles";
import { useRowKeys } from "@/components/datamatics/useRowKeys";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { leadTitle, type Lead } from "./leadMeta";
import { StatusSelect } from "./StatusSelect";

const COLUMNS =
  "grid grid-cols-[76px_minmax(0,1fr)_52px] gap-3 @3xl/main:grid-cols-[148px_minmax(0,1.5fr)_minmax(0,1fr)_32px_60px] @3xl/main:gap-4 @5xl/main:grid-cols-[148px_minmax(0,1.6fr)_minmax(0,1fr)_32px_minmax(0,0.9fr)_60px]";
const FROM_MEDIUM = "hidden @3xl/main:block";
const FROM_WIDE = "hidden @5xl/main:block";

interface LeadsTableProps {
  leads: Lead[];
  paginationStatus:
    | "LoadingFirstPage"
    | "CanLoadMore"
    | "LoadingMore"
    | "Exhausted";
  onLoadMore: () => void;
  onOpen: (lead: Lead) => void;
  order: "asc" | "desc";
  onToggleOrder: () => void;
  isSearching: boolean;
  hasActiveFilters: boolean;
  emptyActions: ReactNode;
}

export function LeadsTable({
  leads,
  paginationStatus,
  onLoadMore,
  onOpen,
  order,
  onToggleOrder,
  isSearching,
  hasActiveFilters,
  emptyActions,
}: LeadsTableProps) {
  const listRef = useRef<HTMLDivElement>(null);
  useRowKeys(listRef);

  if (paginationStatus === "LoadingFirstPage") {
    return (
      <SkeletonRows
        className={cn(COLUMNS, "h-14 @3xl/main:h-11")}
        columns={[
          "w-16 @3xl/main:w-28",
          "w-3/5",
          "w-10",
          cn("w-4", FROM_MEDIUM),
          cn("w-10", FROM_MEDIUM),
          cn("w-10", FROM_WIDE),
        ]}
      />
    );
  }

  if (leads.length === 0) {
    return (
      <div className={cn("py-8", GUTTER)}>
        <StateFrame
          title={hasActiveFilters ? "No leads match these filters" : "No leads yet"}
          body={
            hasActiveFilters
              ? "Clear a filter or try a different search."
              : "Leads appear when visitors share their details in the chat widget. You can also add one yourself or import a CSV file."
          }
          action={emptyActions}
        />
      </div>
    );
  }

  const SortIcon = order === "desc" ? ArrowDown : ArrowUp;

  return (
    <div className={TABLE}>
      <div className={cn(TABLE_HEAD, COLUMNS)}>
        <span>Status</span>
        <span>Contact</span>
        <span className={FROM_MEDIUM}>Service</span>
        <span className={FROM_MEDIUM}>Fit</span>
        <span className={FROM_WIDE}>Category</span>
        {isSearching ? (
          <span title="Search results are ordered by relevance">Added</span>
        ) : (
          <button
            type="button"
            onClick={onToggleOrder}
            aria-label={
              order === "desc"
                ? "Added, newest first. Show oldest first"
                : "Added, oldest first. Show newest first"
            }
            className="flex items-center gap-1 uppercase hover:text-foreground"
          >
            Added
            <SortIcon className="size-3 shrink-0" aria-hidden />
          </button>
        )}
      </div>

      <div ref={listRef} role="list" aria-label="Leads">
        {leads.map((lead) => (
          <div
            key={lead._id}
            role="listitem"
            className={cn(TABLE_ROW, COLUMNS, "min-h-14 @3xl/main:min-h-11")}
          >
            <SignalFlash
              signature={[lead.status, lead.name, lead.email, lead.notes].join("|")}
            />
            <StatusSelect
              lead={lead}
              className="flex-col items-start gap-1.5 @3xl/main:flex-row @3xl/main:items-center @3xl/main:gap-2.5"
            />
            <button
              type="button"
              data-row
              onClick={() => onOpen(lead)}
              className={cn(
                ROW_ACTION,
                "flex min-w-0 cursor-pointer flex-col text-sm @3xl/main:flex-row @3xl/main:items-baseline @3xl/main:gap-3",
              )}
            >
              <span
                className={cn(
                  "max-w-full truncate @3xl/main:max-w-[60%] @3xl/main:shrink-0",
                  lead.status === "closed" && ROW_MUTED,
                )}
              >
                {leadTitle(lead)}
              </span>
              {lead.name && lead.email && (
                <span className={cn("data truncate text-[12px]", ROW_MUTED)}>
                  {lead.email}
                </span>
              )}
            </button>
            <span className={cn("truncate text-[13px]", ROW_MUTED, FROM_MEDIUM)}>
              {lead.service}
            </span>
            <span className={cn("data text-[12px]", FROM_MEDIUM)}>
              {lead.fitScore}
            </span>
            <span className={cn("truncate text-[13px]", ROW_MUTED, FROM_WIDE)}>
              {lead.category}
            </span>
            <time
              dateTime={new Date(lead.createdAt).toISOString()}
              title={new Date(lead.createdAt).toLocaleString("en-GB")}
              className={cn("data text-[12px] whitespace-nowrap", ROW_MUTED)}
            >
              {formatDay(lead.createdAt)}
            </time>
          </div>
        ))}
      </div>

      <div
        className={cn(
          "data flex min-h-14 items-center justify-between gap-4 text-[12px] text-muted-foreground",
          GUTTER,
        )}
      >
        <span>
          {leads.length} shown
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
    </div>
  );
}
