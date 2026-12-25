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

export const STATUS_STYLES: Record<LeadStatus, string> = {
  new: "bg-primary/10 text-primary border-primary/20",
  contacted:
    "bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-400",
  closed: "bg-muted text-muted-foreground border-border",
};

export function sourceLabel(source: LeadSource): string {
  return LEAD_SOURCES.find((s) => s.value === source)?.label ?? source;
}

export function formatLeadDate(timestamp: number): string {
  const diffMin = Math.floor((Date.now() - timestamp) / 60_000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year:
      new Date(timestamp).getFullYear() === new Date().getFullYear()
        ? undefined
        : "numeric",
  });
}
