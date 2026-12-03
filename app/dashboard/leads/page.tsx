"use client";

import { useConvex, usePaginatedQuery, useQuery } from "convex/react";
import { Download, Loader2, Plus, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { AddLeadPanel } from "@/components/leads/AddLeadPanel";
import { LeadsTable } from "@/components/leads/LeadsTable";
import {
  LEAD_SOURCES,
  type LeadSource,
  type LeadStatus,
} from "@/components/leads/leadMeta";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | LeadStatus;

const PIPELINE: { key: StatusFilter; label: string; countKey: "total" | LeadStatus }[] = [
  { key: "all", label: "All leads", countKey: "total" },
  { key: "new", label: "New", countKey: "new" },
  { key: "contacted", label: "Contacted", countKey: "contacted" },
  { key: "closed", label: "Closed", countKey: "closed" },
];

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export default function LeadsPage() {
  const convex = useConvex();
  const currentWorkspace = useQuery(api.workspaces.getCurrentWorkspace);
  const hasWorkspace = Boolean(currentWorkspace?.workspace);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | LeadSource>("all");
  const [searchInput, setSearchInput] = useState("");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [addOpen, setAddOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const search = useDebouncedValue(searchInput.trim(), 250);

  const filters = {
    ...(statusFilter !== "all" ? { status: statusFilter } : {}),
    ...(sourceFilter !== "all" ? { source: sourceFilter } : {}),
    ...(search ? { search } : {}),
  };

  const counts = useQuery(api.leads.getLeadCounts, hasWorkspace ? {} : "skip");
  const { results, status, loadMore } = usePaginatedQuery(
    api.leads.listLeads,
    hasWorkspace ? { ...filters, order } : "skip",
    { initialNumItems: 25 },
  );

  async function handleExport() {
    setExporting(true);
    setExportNotice(null);
    try {
      const result = await convex.query(api.leads.exportLeadsCsv, filters);
      // Prepend a BOM so Excel opens UTF-8 names correctly.
      const blob = new Blob(["﻿" + result.csv], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `resolvd-leads-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportNotice(
        result.truncated
          ? `Exported the newest ${result.rowCount.toLocaleString()} leads. Narrow the filters to export the rest.`
          : `Exported ${result.rowCount.toLocaleString()} lead${result.rowCount === 1 ? "" : "s"}.`,
      );
    } catch {
      setExportNotice("Export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  if (currentWorkspace === undefined) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2.5 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        Loading leads...
      </div>
    );
  }

  if (!currentWorkspace?.workspace) {
    return (
      <div className="mx-auto max-w-lg py-12 text-center text-sm text-muted-foreground">
        Select or create a workspace to manage leads.
      </div>
    );
  }

  const hasActiveFilters =
    statusFilter !== "all" || sourceFilter !== "all" || Boolean(search);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
            Leads
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Contacts captured by your widget, moved from first touch to closed.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handleExport}
            disabled={exporting}
            className="gap-1.5"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Export CSV
          </Button>
          <Button onClick={() => setAddOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Add lead
          </Button>
        </div>
      </div>

      {exportNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground"
        >
          {exportNotice}
          <button
            type="button"
            onClick={() => setExportNotice(null)}
            className="rounded p-0.5 hover:bg-muted hover:text-foreground"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {addOpen && <AddLeadPanel onClose={() => setAddOpen(false)} />}

      {/* Pipeline summary doubles as the status filter */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="tablist" aria-label="Filter by status">
        {PIPELINE.map((stage) => {
          const active = statusFilter === stage.key;
          const count = counts?.[stage.countKey];
          return (
            <button
              key={stage.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(stage.key)}
              className={cn(
                "rounded-xl border bg-card px-4 py-3 text-left transition-colors",
                active
                  ? "border-primary/40 ring-1 ring-primary/30"
                  : "border-border hover:border-foreground/20",
              )}
            >
              <div
                className={cn(
                  "text-xs font-medium",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                {stage.label}
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums tracking-[-0.02em] text-foreground">
                {count === undefined ? (
                  <span className="text-muted-foreground/40">–</span>
                ) : (
                  count.toLocaleString()
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, email, or phone"
              aria-label="Search leads"
              className="h-9 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          </div>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as "all" | LeadSource)}
            aria-label="Filter by source"
            className="h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <option value="all">All sources</option>
            {LEAD_SOURCES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStatusFilter("all");
                setSourceFilter("all");
                setSearchInput("");
              }}
            >
              Clear filters
            </Button>
          )}
        </div>

        <LeadsTable
          leads={results}
          paginationStatus={status}
          onLoadMore={() => loadMore(25)}
          order={order}
          onToggleOrder={() => setOrder((o) => (o === "desc" ? "asc" : "desc"))}
          isSearching={Boolean(search)}
          hasActiveFilters={hasActiveFilters}
        />
      </div>
    </div>
  );
}
