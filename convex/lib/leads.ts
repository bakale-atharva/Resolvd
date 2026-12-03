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

export function buildLeadSearchText(lead: LeadContactInput): string {
  return [lead.name, lead.email, lead.phone]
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
    notes?: string;
  },
): Promise<Id<"leads">> {
  const contact = normalizeLeadContact(args.contact);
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
      ...(args.notes ? { notes: args.notes } : {}),
      source: args.source,
      status: "new",
      searchText: buildLeadSearchText(contact),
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
