"use client";

import { useRef, type ReactNode } from "react";
import { SkeletonRows } from "@/components/datamatics/Skeleton";
import {
  ROW_ACTION,
  ROW_MUTED,
  TABLE,
  TABLE_HEAD,
} from "@/components/datamatics/styles";
import { useRowKeys } from "@/components/datamatics/useRowKeys";
import { cn } from "@/lib/utils";
import { leadTitle, OUTREACH_STEPS, type Lead } from "./leadMeta";
import {
  LeadsEmpty,
  LeadsFooter,
  type PaginationStatus,
} from "./LeadsListParts";
import { StickyScrollX } from "./StickyScrollX";
import { StatusSelect } from "./StatusSelect";
import {
  FollowUpInput,
  NoteInput,
  OutcomeSelect,
  StepToggle,
} from "./TrackingControls";

const COLUMNS =
  "grid w-max min-w-full grid-cols-[148px_140px_96px_repeat(6,104px)_172px_132px_minmax(260px,1fr)] gap-4 @3xl/main:grid-cols-[232px_140px_96px_repeat(6,104px)_172px_132px_minmax(260px,1fr)]";
/** Stays in place while the other columns scroll under it. */
const STICKY =
  "sticky left-0 z-20 -ml-3 flex self-stretch border-r border-border pl-3 pr-3 @3xl/main:-ml-6 @3xl/main:pl-6";

/** One row per lead, one column per thing to track about reaching them. */
export function TrackerTable({
  leads,
  paginationStatus,
  onLoadMore,
  onOpen,
  hasActiveFilters,
  emptyActions,
}: {
  leads: Lead[];
  paginationStatus: PaginationStatus;
  onLoadMore: () => void;
  onOpen: (lead: Lead) => void;
  hasActiveFilters: boolean;
  emptyActions: ReactNode;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  useRowKeys(listRef);

  if (paginationStatus === "LoadingFirstPage") {
    return (
      <div className="overflow-hidden">
        <SkeletonRows
          className={cn(COLUMNS, "h-14")}
          columns={[
            "w-4/5",
            "w-24",
            "w-12",
            ...OUTREACH_STEPS.map(() => "w-12"),
            "w-24",
            "w-20",
            "w-3/5",
          ]}
        />
      </div>
    );
  }

  if (leads.length === 0) {
    return <LeadsEmpty hasActiveFilters={hasActiveFilters} actions={emptyActions} />;
  }

  return (
    <div className={TABLE}>
      <StickyScrollX>
        <div className={cn(TABLE_HEAD, COLUMNS, "whitespace-nowrap")}>
          <span className={cn(STICKY, "items-center bg-background")}>Lead</span>
          <span>Status</span>
          <span>Contact by</span>
          {OUTREACH_STEPS.map((step) => (
            <span key={step.value}>{step.short}</span>
          ))}
          <span>Next follow-up</span>
          <span>Outcome</span>
          <span className="pl-2">Note</span>
        </div>

        <div ref={listRef} role="list" aria-label="Lead tracker">
          {leads.map((lead) => (
            <div
              key={lead._id}
              role="listitem"
              className={cn(
                COLUMNS,
                "group/row min-h-14 items-center border-b border-border px-3 hover:bg-tile @3xl/main:px-6",
              )}
            >
              <div
                className={cn(
                  STICKY,
                  "group min-w-0 flex-col justify-center bg-background group-hover/row:bg-tile has-[[data-row]:focus-visible]:bg-foreground has-[[data-row]:focus-visible]:text-background",
                )}
              >
                <button
                  type="button"
                  data-row
                  onClick={() => onOpen(lead)}
                  className={cn(ROW_ACTION, "flex min-w-0 cursor-pointer flex-col text-sm")}
                >
                  <span
                    className={cn(
                      "max-w-full truncate",
                      lead.status === "closed" && ROW_MUTED,
                    )}
                  >
                    {leadTitle(lead)}
                  </span>
                  {lead.name && lead.email && (
                    <span className={cn("data max-w-full truncate text-[12px]", ROW_MUTED)}>
                      {lead.email}
                    </span>
                  )}
                </button>
              </div>
              <StatusSelect lead={lead} />
              <span
                title={lead.contactRoute}
                className="truncate text-[13px] text-muted-foreground"
              >
                {lead.contactRoute}
              </span>
              {OUTREACH_STEPS.map((step) => (
                <StepToggle key={step.value} lead={lead} step={step.value} />
              ))}
              <FollowUpInput lead={lead} />
              <OutcomeSelect lead={lead} />
              <NoteInput lead={lead} />
            </div>
          ))}
        </div>
      </StickyScrollX>

      <LeadsFooter
        shown={leads.length}
        paginationStatus={paginationStatus}
        onLoadMore={onLoadMore}
      />
    </div>
  );
}
