"use client";

import { useRef } from "react";
import { Segmented } from "@/components/datamatics/Segmented";
import { SignalFlash } from "@/components/datamatics/SignalFlash";
import { Skeleton } from "@/components/datamatics/Skeleton";
import { StateFrame } from "@/components/datamatics/StateFrame";
import { useRowKeys } from "@/components/datamatics/useRowKeys";
import { Button } from "@/components/ui/button";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

export type InboxFilter = "all" | "unread" | "unassigned" | "mine";
export type InboxStatusFilter = "all" | "open" | "closed";

export interface InboxConversationItem {
  _id: Id<"conversations">;
  visitorName?: string;
  visitorEmail?: string;
  status: "open" | "closed";
  mode: "ai" | "human";
  assignedToUserId?: string;
  unreadCount: number;
  lastMessagePreview?: string;
  lastMessageAt: number;
  assignee: {
    clerkUserId: string;
    name: string;
    email: string;
    imageUrl: string | null;
  } | null;
}

export interface InboxCounts {
  all: number;
  unread: number;
  unassigned: number;
  mine: number;
  newLeads: number;
}

function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "now";
  if (diffMin < 60) return `${diffMin}m`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

interface InboxConversationListProps {
  filter: InboxFilter;
  onFilterChange: (filter: InboxFilter) => void;
  statusFilter: InboxStatusFilter;
  onStatusFilterChange: (status: InboxStatusFilter) => void;
  counts: InboxCounts | undefined;
  conversations: InboxConversationItem[];
  paginationStatus:
    | "LoadingFirstPage"
    | "CanLoadMore"
    | "LoadingMore"
    | "Exhausted";
  onLoadMore: () => void;
  selectedId: Id<"conversations"> | null;
  onSelect: (id: Id<"conversations">) => void;
}

const FILTER_TABS: { key: InboxFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "unassigned", label: "Unassigned" },
  { key: "mine", label: "Mine" },
];

export function InboxConversationList({
  filter,
  onFilterChange,
  statusFilter,
  onStatusFilterChange,
  counts,
  conversations,
  paginationStatus,
  onLoadMore,
  selectedId,
  onSelect,
}: InboxConversationListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  useRowKeys(listRef);

  return (
    <aside className="flex h-full flex-col border-r border-rule">
      <div className="border-b border-rule">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-5 pb-3">
          <h1 className="text-[34px] leading-none font-semibold tracking-[-0.035em]">
            Inbox
          </h1>
          <Segmented
            label="Conversation status"
            name="inbox-status"
            value={statusFilter}
            onChange={onStatusFilterChange}
            options={[
              { value: "all", label: "All" },
              { value: "open", label: "Open" },
              { value: "closed", label: "Closed" },
            ]}
          />
        </div>
        <div
          role="group"
          aria-label="Filter conversations"
          className="flex gap-4 overflow-x-auto px-4 [scrollbar-width:none]"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange(tab.key)}
                className={cn(
                  "shrink-0 border-b py-2.5 text-[13px] focus-visible:-outline-offset-2",
                  active
                    ? "border-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
                <span className="data ml-1.5 text-[11px]">
                  {counts?.[tab.key]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div ref={listRef} className="flex-1 overflow-y-auto">
        {paginationStatus === "LoadingFirstPage" ? (
          <div role="status" aria-label="Loading conversations">
            {[0, 1, 2, 3, 4, 5].map((row) => (
              <div
                key={row}
                className="flex h-[88px] flex-col justify-center gap-3 border-b border-border px-4"
              >
                <Skeleton className="w-32" />
                <Skeleton className="w-full" />
                <Skeleton className="w-16" />
              </div>
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="p-4">
            <StateFrame
              title="No conversations here"
              body={
                filter === "all" && statusFilter === "all"
                  ? "They appear as soon as a visitor writes in your chat widget."
                  : "Pick another filter to see the rest."
              }
            />
          </div>
        ) : (
          <>
            {conversations.map((conv) => {
              const isSelected = conv._id === selectedId;
              const muted = cn(
                "group-focus-visible:text-background",
                isSelected ? "text-background" : "text-muted-foreground",
              );
              return (
                <button
                  key={conv._id}
                  type="button"
                  data-row
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => onSelect(conv._id)}
                  className={cn(
                    "group relative flex min-h-[88px] w-full flex-col justify-center gap-1 border-b border-border px-4 py-3 text-left focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none",
                    isSelected ? "inverted" : "hover:bg-tile",
                  )}
                >
                  <SignalFlash
                    signature={[conv.lastMessageAt, conv.mode, conv.status].join("|")}
                  />
                  <span className="flex w-full items-baseline justify-between gap-3">
                    <span
                      className={cn(
                        "truncate text-sm",
                        conv.unreadCount > 0 && "font-semibold",
                      )}
                    >
                      {conv.visitorName || conv.visitorEmail || "Website visitor"}
                    </span>
                    <span className={cn("data shrink-0 text-[11px]", muted)}>
                      {formatRelativeTime(conv.lastMessageAt)}
                    </span>
                  </span>
                  <span className={cn("w-full truncate text-[13px]", muted)}>
                    {conv.lastMessagePreview || "Started a conversation"}
                  </span>
                  <span
                    className={cn(
                      "data flex w-full items-center justify-between gap-3 text-[11px]",
                      muted,
                    )}
                  >
                    <span className="truncate">
                      {conv.mode === "human" ? "Person" : "AI"}
                      {conv.status === "closed" && " · Closed"}
                      {conv.assignee && ` · ${conv.assignee.name}`}
                    </span>
                    {conv.unreadCount > 0 && (
                      <span
                        className={cn(
                          "shrink-0 group-focus-visible:text-background",
                          !isSelected && "text-foreground",
                        )}
                      >
                        {conv.unreadCount} unread
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
            {(paginationStatus === "CanLoadMore" ||
              paginationStatus === "LoadingMore") && (
              <div className="p-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onLoadMore}
                  disabled={paginationStatus === "LoadingMore"}
                >
                  {paginationStatus === "LoadingMore"
                    ? "Loading more"
                    : "Load more"}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
