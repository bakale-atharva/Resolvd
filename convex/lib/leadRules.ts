/**
 * Lead field rules shared by the backend and the browser's import preview.
 * Keep this file free of Convex server imports so both can load it.
 */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Most rows a single `importLeads` call accepts. */
export const MAX_IMPORT_ROWS = 100;

export const LEAD_TEXT_FIELDS = {
  name: { label: "Name", max: 200 },
  email: { label: "Email", max: 320 },
  phone: { label: "Phone", max: 50 },
  service: { label: "Service", max: 200 },
  category: { label: "Category", max: 200 },
  website: { label: "Website", max: 2048 },
  address: { label: "Address", max: 500 },
  reason: { label: "Reason", max: 5000 },
  firstLine: { label: "First line", max: 5000 },
  contactRoute: { label: "Contact route", max: 200 },
  postUrl: { label: "Post URL", max: 2048 },
  author: { label: "Author", max: 200 },
} as const;

export type LeadTextField = keyof typeof LEAD_TEXT_FIELDS;

type LeadInput = Partial<Record<LeadTextField, string>> & { fitScore?: number };

/** Returns why a lead's values can't be stored, or `null` when they can. */
export function findLeadProblem(lead: LeadInput): string | null {
  const email = lead.email?.trim();
  if (email && !EMAIL_PATTERN.test(email)) return "Email address is not valid";
  for (const field of Object.keys(LEAD_TEXT_FIELDS) as LeadTextField[]) {
    const { label, max } = LEAD_TEXT_FIELDS[field];
    if ((lead[field]?.trim().length ?? 0) > max) return `${label} is too long`;
  }
  if (lead.fitScore !== undefined && !Number.isFinite(lead.fitScore)) {
    return "Fit score must be a number";
  }
  return null;
}

/** Imports need an email: it is what stops the same lead being added twice. */
export function findImportProblem(lead: LeadInput): string | null {
  if (!lead.email?.trim()) return "No email address";
  return findLeadProblem(lead);
}
