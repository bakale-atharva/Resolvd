"use client";

import { useMutation } from "convex/react";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { StageGauge } from "@/components/datamatics/StageGauge";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import {
  LEAD_STATUSES,
  leadTitle,
  STATUS_STAGES,
  type Lead,
  type LeadStatus,
} from "./leadMeta";

export function StatusSelect({
  lead,
  onChanged,
  className,
}: {
  lead: Lead;
  onChanged?: (status: LeadStatus) => void;
  className?: string;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const updateStatus = useMutation(
    api.leads.updateLeadStatus,
  ).withOptimisticUpdate((store, args) => {
    // Patch every cached page so the mark changes at once.
    for (const { args: queryArgs, value } of store.getAllQueries(
      api.leads.listLeads,
    )) {
      if (!value) continue;
      store.setQuery(api.leads.listLeads, queryArgs, {
        ...value,
        page: value.page.map((l) =>
          l._id === args.leadId ? { ...l, status: args.status } : l,
        ),
      });
    }
  });

  async function change(status: LeadStatus) {
    const previous = lead.status;
    setPending(true);
    setFailed(false);
    onChanged?.(status);
    try {
      await updateStatus({ leadId: lead._id, status });
    } catch {
      onChanged?.(previous);
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <span className={cn("relative z-10 inline-flex items-center gap-2.5", className)}>
      <StageGauge stage={STATUS_STAGES[lead.status]} />
      <span className="data flex items-center gap-1 text-[12px]">
        {failed
          ? "Not saved"
          : LEAD_STATUSES.find((s) => s.value === lead.status)?.label}
        <ChevronDown className="size-3 opacity-60" aria-hidden />
      </span>
      <select
        aria-label={`Status for ${leadTitle(lead)}`}
        value={lead.status}
        disabled={pending}
        onChange={(event) => change(event.target.value as LeadStatus)}
        className="absolute -inset-x-1 -inset-y-1.5 cursor-pointer appearance-none border border-transparent bg-transparent text-transparent outline-none focus-visible:border-ring focus-visible:outline-none [&>option]:bg-popover [&>option]:text-popover-foreground"
      >
        {LEAD_STATUSES.map((status) => (
          <option key={status.value} value={status.value}>
            {status.label}
          </option>
        ))}
      </select>
      <span role="status" className="sr-only">
        {failed && "Couldn't save the status. Try again."}
      </span>
    </span>
  );
}
