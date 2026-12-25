import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { syncLeadInsert, syncLeadUpdate } from "./aggregates";

export type LeadSource = Doc<"leads">["source"];
export type LeadStatus = Doc<"leads">["status"];

export interface LeadContactInput {
  name?: string;
  email?: string;
  phone?: string;
}

export type LeadDetails = Pick<
  Doc<"leads">,
  | "service"
  | "fitScore"
  | "category"
  | "website"
  | "address"
  | "reason"
  | "firstLine"
  | "contactRoute"
  | "foundOn"
  | "postUrl"
  | "author"
>;

const DETAIL_TEXT_LIMITS = {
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

type DetailTextKey = keyof typeof DETAIL_TEXT_LIMITS;

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/** Trims contact fields and lowercases the email so dedupe is case-insensitive. */
export function normalizeLeadContact(input: LeadContactInput) {
  const email = clean(input.email)?.toLowerCase();
  return {
    name: clean(input.name),
    email,
    phone: clean(input.phone),
  };
}

/**
 * Trims lead details and drops blank ones, so an empty value never overwrites
 * a stored one. Throws a `ConvexError` when a value is invalid.
 */
export function normalizeLeadDetails(input: LeadDetails): LeadDetails {
  const details: LeadDetails = {};
  for (const key of Object.keys(DETAIL_TEXT_LIMITS) as DetailTextKey[]) {
    const value = clean(input[key]);
    if (value === undefined) continue;
    const { label, max } = DETAIL_TEXT_LIMITS[key];
    if (value.length > max) {
      throw new ConvexError(`${label} is too long`);
    }
    details[key] = value;
  }
  if (input.fitScore !== undefined) {
    if (!Number.isFinite(input.fitScore)) {
      throw new ConvexError("Fit score must be a number");
    }
    details.fitScore = input.fitScore;
  }
  if (input.foundOn !== undefined) details.foundOn = input.foundOn;
  return details;
}

export function buildLeadSearchText(
  lead: LeadContactInput &
    Pick<LeadDetails, "service" | "category" | "website" | "address">,
): string {
  return [
    lead.name,
    lead.email,
    lead.phone,
    lead.service,
    lead.category,
    // Without the prefix, so "https" or "www" does not match every lead.
    lead.website?.trim().replace(/^https?:\/\/(www\.)?/i, ""),
    lead.address,
  ]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .toLowerCase();
}

/**
 * Creates or updates a lead in a workspace, deduplicating on
 * (`conversation.leadId`, then workspace + email). Keeps the `leadsByStatus`
 * aggregate in sync in the same transaction and links the conversation.
 *
 * Callers are responsible for authorization before invoking this helper.
 */
export async function upsertLead(
  ctx: MutationCtx,
  args: {
    workspaceId: Id<"workspaces">;
    conversationId?: Id<"conversations">;
    source: LeadSource;
    contact: LeadContactInput;
    details?: LeadDetails;
    notes?: string;
  },
): Promise<Id<"leads">> {
  const contact = normalizeLeadContact(args.contact);
  const details = normalizeLeadDetails(args.details ?? {});
  const now = Date.now();

  let existing: Doc<"leads"> | null = null;

  if (args.conversationId) {
    const conversation = await ctx.db.get(args.conversationId);
    if (conversation?.leadId) {
      const linked = await ctx.db.get(conversation.leadId);
      if (linked && linked.workspaceId === args.workspaceId) {
        existing = linked;
      }
    }
  }

  if (!existing && contact.email) {
    existing = await ctx.db
      .query("leads")
      .withIndex("by_workspaceId_and_email", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("email", contact.email),
      )
      .first();
  }

  let leadId: Id<"leads">;

  if (existing) {
    const merged = {
      ...existing,
      ...details,
      name: contact.name ?? existing.name,
      email: contact.email ?? existing.email,
      phone: contact.phone ?? existing.phone,
    };
    await ctx.db.patch(existing._id, {
      ...(contact.name ? { name: contact.name } : {}),
      ...(contact.email ? { email: contact.email } : {}),
      ...(contact.phone ? { phone: contact.phone } : {}),
      ...(args.conversationId && !existing.conversationId
        ? { conversationId: args.conversationId }
        : {}),
      ...details,
      ...(args.notes !== undefined ? { notes: args.notes } : {}),
      searchText: buildLeadSearchText(merged),
      updatedAt: now,
    });
    const updated = await ctx.db.get(existing._id);
    if (updated) {
      await syncLeadUpdate(ctx, existing, updated);
    }
    leadId = existing._id;
  } else {
    leadId = await ctx.db.insert("leads", {
      workspaceId: args.workspaceId,
      ...(args.conversationId ? { conversationId: args.conversationId } : {}),
      ...(contact.name ? { name: contact.name } : {}),
      ...(contact.email ? { email: contact.email } : {}),
      ...(contact.phone ? { phone: contact.phone } : {}),
      ...details,
      ...(args.notes ? { notes: args.notes } : {}),
      source: args.source,
      status: "new",
      searchText: buildLeadSearchText({ ...contact, ...details }),
      createdAt: now,
      updatedAt: now,
    });
    const inserted = await ctx.db.get(leadId);
    if (inserted) {
      await syncLeadInsert(ctx, inserted);
    }
  }

  if (args.conversationId) {
    const conversation = await ctx.db.get(args.conversationId);
    if (conversation && conversation.leadId !== leadId) {
      await ctx.db.patch(args.conversationId, { leadId });
    }
  }

  return leadId;
}

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Escapes a CSV cell per RFC 4180 and neutralises spreadsheet formula
 * injection by prefixing cells that start with `= + - @` with a quote.
 */
export function csvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return "";
  let text = String(value);
  if (typeof value === "string" && CSV_FORMULA_PREFIX.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}
