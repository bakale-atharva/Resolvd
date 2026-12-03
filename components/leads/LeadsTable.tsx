"use client";

import { useMutation } from "convex/react";
import { ArrowDown, ArrowUp, Loader2, MessageSquare, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import {
  formatLeadDate,
  LEAD_STATUSES,
  sourceLabel,
  STATUS_STYLES,
  type Lead,
  type LeadStatus,
} from "./leadMeta";

interface LeadsTableProps {
  leads: Lead[];
  paginationStatus:
    | "LoadingFirstPage"
    | "CanLoadMore"
    | "LoadingMore"
    | "Exhausted";
  onLoadMore: () => void;
  order: "asc" | "desc";
  onToggleOrder: () => void;
  isSearching: boolean;
  hasActiveFilters: boolean;
}

function StatusSelect({ lead }: { lead: Lead }) {
  const updateStatus = useMutation(api.leads.updateLeadStatus).withOptimisticUpdate(
    (store, args) => {
      // Patch every cached listLeads page so the pill updates instantly.
      for (const { args: qArgs, value } of store.getAllQueries(api.leads.listLeads)) {
        if (!value) continue;
        store.setQuery(api.leads.listLeads, qArgs, {
          ...value,
          page: value.page.map((l) =>
            l._id === args.leadId ? { ...l, status: args.status } : l,
          ),
        });
      }
    },
  );
  const [pendingId, setPendingId] = useState<Id<"leads"> | null>(null);

  return (
    <div className="relative inline-flex items-center">
      <select
        aria-label={`Status for ${lead.name ?? lead.email ?? "lead"}`}
        value={lead.status}
        disabled={pendingId === lead._id}
        onChange={async (e) => {
          setPendingId(lead._id);
          try {
            await updateStatus({
              leadId: lead._id,
              status: e.target.value as LeadStatus,
            });
          } finally {
            setPendingId(null);
          }
        }}
        className={cn(
          "h-7 cursor-pointer appearance-none rounded-full border py-0 pl-2.5 pr-6 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          STATUS_STYLES[lead.status],
        )}
      >
        {LEAD_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 10 6"
        className="pointer-events-none absolute right-2 h-1.5 w-2.5 opacity-60"
      >
        <path d="M1 1l4 4 4-4" stroke="currentColor" fill="none" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

export function LeadsTable({
  leads,
  paginationStatus,
  onLoadMore,
  order,
  onToggleOrder,
  isSearching,
  hasActiveFilters,
}: LeadsTableProps) {
  if (paginationStatus === "LoadingFirstPage") {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        Loading leads...
      </div>
    );
  }

  if (leads.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center px-6 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Users className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-medium text-foreground">
          {hasActiveFilters ? "No leads match these filters" : "No leads yet"}
        </p>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">
          {hasActiveFilters
            ? "Try a different search, status, or source."
            : "Leads appear here when visitors share their details through the chat widget, or when you add one manually."}
        </p>
      </div>
    );
  }

  const SortIcon = order === "desc" ? ArrowDown : ArrowUp;

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
              <th scope="col" className="px-4 py-2.5 font-medium">Contact</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Phone</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Source</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
              <th
                scope="col"
                className="px-4 py-2.5 font-medium"
                aria-sort={
                  isSearching ? undefined : order === "desc" ? "descending" : "ascending"
                }
              >
                {isSearching ? (
                  <span title="Search results are ordered by relevance">Created</span>
                ) : (
                  <button
                    type="button"
                    onClick={onToggleOrder}
                    className="inline-flex items-center gap-1 rounded hover:text-foreground"
                  >
                    Created
                    <SortIcon className="h-3 w-3" />
                  </button>
                )}
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                <span className="sr-only">Conversation</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {leads.map((lead) => (
              <tr key={lead._id} className="group hover:bg-muted/40">
                <td className="max-w-[280px] px-4 py-3">
                  <div className="truncate font-medium text-foreground">
                    {lead.name ?? (
                      <span className="text-muted-foreground">Unnamed visitor</span>
                    )}
                  </div>
                  {lead.email && (
                    <a
                      href={`mailto:${lead.email}`}
                      className="block truncate text-xs text-muted-foreground hover:text-primary hover:underline"
                    >
                      {lead.email}
                    </a>
                  )}
                  {lead.notes && (
                    <p
                      className="mt-0.5 truncate text-xs text-muted-foreground/80"
                      title={lead.notes}
                    >
                      {lead.notes}
                    </p>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted-foreground">
                  {lead.phone ?? "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                  {sourceLabel(lead.source)}
                </td>
                <td className="px-4 py-3">
                  <StatusSelect lead={lead} />
                </td>
                <td
                  className="whitespace-nowrap px-4 py-3 tabular-nums text-muted-foreground"
                  title={new Date(lead.createdAt).toLocaleString()}
                >
                  {formatLeadDate(lead.createdAt)}
                </td>
                <td className="px-4 py-3 text-right">
                  {lead.conversationId ? (
                    <Link
                      href={`/dashboard/inbox?conversation=${lead.conversationId}`}
                      className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Open chat
                    </Link>
                  ) : (
                    <span className="text-xs text-muted-foreground/60">No chat</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-border px-4 py-3 text-xs text-muted-foreground">
        <span className="tabular-nums">
          Showing {leads.length} lead{leads.length === 1 ? "" : "s"}
        </span>
        {paginationStatus !== "Exhausted" && (
          <Button
            variant="outline"
            size="sm"
            onClick={onLoadMore}
            disabled={paginationStatus === "LoadingMore"}
            className="gap-1.5"
          >
            {paginationStatus === "LoadingMore" && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            Load more
          </Button>
        )}
      </div>
    </div>
  );
}
