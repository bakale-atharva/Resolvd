import type { Stage } from "@/components/datamatics/StageGauge";
import type { Doc } from "@/convex/_generated/dataModel";

export type Lead = Doc<"leads">;
export type LeadStatus = Lead["status"];
export type LeadSource = Lead["source"];
export type LeadOutcome = NonNullable<Lead["outcome"]>;
export type OutreachStep = keyof NonNullable<Lead["outreach"]>;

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

export const LEAD_OUTCOMES: { value: LeadOutcome; label: string }[] = [
  { value: "interested", label: "Interested" },
  { value: "not_now", label: "Not now" },
  { value: "not_interested", label: "Not interested" },
  { value: "won", label: "Won" },
];

/** In the order they usually happen. `short` fits a column heading. */
export const OUTREACH_STEPS: {
  value: OutreachStep;
  label: string;
  short: string;
}[] = [
  { value: "emailSent", label: "Email sent", short: "Email sent" },
  { value: "dmSent", label: "DM sent", short: "DM sent" },
  { value: "firstFollowUp", label: "First follow-up", short: "Follow-up 1" },
  { value: "secondFollowUp", label: "Second follow-up", short: "Follow-up 2" },
  { value: "replied", label: "Replied", short: "Replied" },
  { value: "callBooked", label: "Call booked", short: "Call booked" },
];

/** What `setOutreachStep` does to a lead, for showing it before it is saved. */
export function withStep(lead: Lead, step: OutreachStep, done: boolean): Lead {
  const outreach = { ...lead.outreach };
  if (done) outreach[step] ??= Date.now();
  else delete outreach[step];
  return {
    ...lead,
    outreach,
    status: done && lead.status === "new" ? "contacted" : lead.status,
  };
}

/** True from the follow-up day on, until the lead is closed or decided. */
export function isFollowUpDue(lead: Lead): boolean {
  if (!lead.nextFollowUp || lead.status === "closed") return false;
  if (lead.outcome === "won" || lead.outcome === "not_interested") return false;
  // Swedish dates are written YYYY-MM-DD, in the viewer's own time zone.
  return lead.nextFollowUp <= new Date().toLocaleDateString("sv-SE");
}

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
