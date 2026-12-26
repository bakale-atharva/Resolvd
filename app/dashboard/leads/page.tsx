"use client";

import { useConvex, usePaginatedQuery, useQuery } from "convex/react";
import { X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ActivityBand } from "@/components/datamatics/ActivityBand";
import { padCount } from "@/components/datamatics/format";
import { PageHeader } from "@/components/datamatics/PageHeader";
import { Segmented } from "@/components/datamatics/Segmented";
import { PageSkeleton } from "@/components/datamatics/Skeleton";
import { StateFrame } from "@/components/datamatics/StateFrame";
import { GUTTER, INPUT, SELECT } from "@/components/datamatics/styles";
import { AddLeadPanel } from "@/components/leads/AddLeadPanel";
import { ImportLeadsDialog } from "@/components/leads/ImportLeadsDialog";
import { LeadPanel } from "@/components/leads/LeadPanel";
import { LeadsTable } from "@/components/leads/LeadsTable";
import { TrackerTable } from "@/components/leads/TrackerTable";
import {
  LEAD_SOURCES,
  type Lead,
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
  // useSearchParams requires a Suspense boundary for static rendering.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LeadsPageContent />
    </Suspense>
  );
}

function LeadsPageContent() {
  // In the address, so a reload or a bookmark opens the same view.
  const view = useSearchParams().get("view") === "tracker" ? "tracker" : "list";
  const convex = useConvex();
  const currentWorkspace = useQuery(api.workspaces.getCurrentWorkspace);
  const hasWorkspace = Boolean(currentWorkspace?.workspace);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | LeadSource>("all");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [opened, setOpened] = useState<Lead | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const search = useDebouncedValue(searchInput.trim(), 250);

  const filters = {
    ...(statusFilter !== "all" ? { status: statusFilter } : {}),
    ...(sourceFilter !== "all" ? { source: sourceFilter } : {}),
    ...(serviceFilter !== "all" ? { service: serviceFilter } : {}),
    ...(search ? { search } : {}),
  };

  const counts = useQuery(api.leads.getLeadCounts, hasWorkspace ? {} : "skip");
  const services = useQuery(
    api.leads.listLeadServices,
    hasWorkspace ? {} : "skip",
  );
  const { results, status, loadMore } = usePaginatedQuery(
    api.leads.listLeads,
    hasWorkspace ? { ...filters, order } : "skip",
    { initialNumItems: 50 },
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
      setExportNotice("Couldn't export the leads. Check your connection and try again.");
    } finally {
      setExporting(false);
    }
  }

  function clearFilters() {
    setStatusFilter("all");
    setSourceFilter("all");
    setServiceFilter("all");
    setSearchInput("");
  }

  if (currentWorkspace === undefined) return <PageSkeleton />;

  if (!currentWorkspace?.workspace) {
    return (
      <div className={cn("py-8", GUTTER)}>
        <StateFrame
          title="No workspace selected"
          body="Pick or create a workspace in the top bar to see its leads."
        />
      </div>
    );
  }

  const hasActiveFilters =
    statusFilter !== "all" ||
    sourceFilter !== "all" ||
    serviceFilter !== "all" ||
    Boolean(search);
  // The open lead can leave the list, for example when its status no longer
  // matches the filter. The panel then keeps showing the last known copy.
  const openLead =
    opened && (results.find((lead) => lead._id === opened._id) ?? opened);
  const tableProps = {
    leads: results,
    paginationStatus: status,
    onLoadMore: () => loadMore(50),
    onOpen: setOpened,
    hasActiveFilters,
    emptyActions: hasActiveFilters ? (
      <Button variant="outline" onClick={clearFilters}>
        Clear filters
      </Button>
    ) : (
      <>
        <Button onClick={() => setAddOpen(true)}>Add lead</Button>
        <Button variant="outline" onClick={() => setImportOpen(true)}>
          Import CSV
        </Button>
      </>
    ),
  };

  return (
    <>
      <PageHeader
        title="Leads"
        meta={
          counts && (
            <>
              {counts.total} leads
              <br />
              {counts.new} new
            </>
          )
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              Import CSV
            </Button>
            <Button variant="outline" onClick={handleExport} disabled={exporting}>
              {exporting ? "Exporting" : "Export CSV"}
            </Button>
            <Button onClick={() => setAddOpen(true)}>Add lead</Button>
          </>
        }
        signal={<ActivityBand />}
      />

      <div
        role="group"
        aria-label="Filter by status"
        className={cn(
          "flex gap-6 overflow-x-auto border-b border-rule [scrollbar-width:none]",
          GUTTER,
        )}
      >
        {PIPELINE.map((stage) => {
          const active = statusFilter === stage.key;
          const count = counts?.[stage.countKey];
          return (
            <button
              key={stage.key}
              type="button"
              aria-pressed={active}
              onClick={() => setStatusFilter(stage.key)}
              className={cn(
                "shrink-0 border-b py-3 text-sm focus-visible:-outline-offset-2",
                active
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {stage.label}
              <span className="data ml-2 text-[12px]">
                {count === undefined ? "" : padCount(count)}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className={cn(
          "flex flex-wrap items-center gap-2 border-b border-border py-3",
          GUTTER,
        )}
      >
        <Segmented
          label="View"
          name="leads-view"
          value={view}
          options={[
            { value: "list", label: "List" },
            { value: "tracker", label: "Tracker" },
          ]}
          onChange={(next) =>
            window.history.replaceState(
              null,
              "",
              next === "tracker" ? "?view=tracker" : window.location.pathname,
            )
          }
        />
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search leads"
          aria-label="Search leads"
          className={cn(INPUT, "w-full @xl/main:w-72")}
        />
        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          aria-label="Filter by service"
          className={cn(SELECT, "w-auto max-w-full")}
        >
          <option value="all">All services</option>
          {services?.map((service) => (
            <option key={service} value={service}>
              {service}
            </option>
          ))}
        </select>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as "all" | LeadSource)}
          aria-label="Filter by source"
          className={cn(SELECT, "w-auto max-w-full")}
        >
          <option value="all">All sources</option>
          {LEAD_SOURCES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {hasActiveFilters && (
          <Button variant="ghost" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {exportNotice && (
        <div
          role="status"
          className={cn(
            "flex min-h-11 items-center justify-between gap-3 border-b border-border text-sm text-muted-foreground",
            GUTTER,
          )}
        >
          {exportNotice}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setExportNotice(null)}
            aria-label="Dismiss"
          >
            <X aria-hidden />
          </Button>
        </div>
      )}

      {view === "tracker" ? (
        <TrackerTable {...tableProps} />
      ) : (
        <LeadsTable
          {...tableProps}
          order={order}
          onToggleOrder={() => setOrder((o) => (o === "desc" ? "asc" : "desc"))}
          isSearching={Boolean(search)}
        />
      )}

      <LeadPanel
        lead={openLead}
        onClose={() => setOpened(null)}
        onChange={setOpened}
      />
      <AddLeadPanel open={addOpen} onClose={() => setAddOpen(false)} />
      <ImportLeadsDialog open={importOpen} onClose={() => setImportOpen(false)} />
    </>
  );
}
