import type { Stage } from "@/components/datamatics/StageGauge";
import type { Doc } from "@/convex/_generated/dataModel";

export type Lead = Doc<"leads">;
export type LeadStatus = Lead["status"];
export type LeadSource = Lead["source"];

export const LEAD_STATUSES: { value: LeadStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "closed", label: "Closed" },
];

export const LEAD_SOURCES: { value: LeadSource; label: string }[] = [
  { value: "widget_gate", label: "Widget form" },
  { value: "chat", label: "Chat" },
  { value: "proactive", label: "Proactive" },
  { value: "manual", label: "Manual" },
  { value: "import", label: "CSV import" },
];

export const STATUS_STAGES: Record<LeadStatus, Stage> = {
  new: "unstarted",
  contacted: "started",
  closed: "completed",
};

export function sourceLabel(source: LeadSource): string {
  return LEAD_SOURCES.find((s) => s.value === source)?.label ?? source;
}

export function leadTitle(lead: Lead): string {
  return lead.name ?? lead.email ?? "Unnamed visitor";
}

/** Lead details can come from a file, so only web addresses become links. */
export function webHref(value: string | undefined): string | undefined {
  return value && /^https?:\/\//i.test(value) ? value : undefined;
}
