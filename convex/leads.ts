import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { internalMutation, mutation, query } from "./_generated/server";
import { leadsByStatus, syncLeadUpdate } from "./lib/aggregates";
import { requireWorkspaceMember } from "./lib/auth";
import {
  EMAIL_PATTERN,
  findImportProblem,
  findLeadProblem,
  MAX_IMPORT_ROWS,
} from "./lib/leadRules";
import { buildLeadSearchText, csvCell, normalizeLeadContact, upsertLead } from "./lib/leads";
import {
  leadDetailFields,
  leadOutcomeValidator,
  leadSourceValidator,
  leadStatusValidator,
  outreachStepValidator,
} from "./schema";

/** Max rows a single CSV export returns (search mode is capped lower by Convex). */
export const MAX_EXPORT_ROWS = 5000;
const MAX_SEARCH_EXPORT_ROWS = 1000;
const MAX_SERVICES = 50;
const MAX_NOTES_LENGTH = 5000;

const sortOrderValidator = v.union(v.literal("asc"), v.literal("desc"));

const leadFilterArgs = {
  status: v.optional(leadStatusValidator),
  source: v.optional(leadSourceValidator),
  service: v.optional(v.string()),
  search: v.optional(v.string()),
};

type LeadFilters = {
  status?: Doc<"leads">["status"];
  source?: Doc<"leads">["source"];
  service?: string;
  search?: string;
};

/**
 * Builds the workspace-scoped lead query for the given filters. Uses the
 * full-text index when a search term is present (relevance order), otherwise
 * the `createdAt` indexes in the requested direction.
 */
function buildLeadsQuery(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
  filters: LeadFilters,
  order: "asc" | "desc",
) {
  const search = filters.search?.trim().toLowerCase();
  if (search) {
    return ctx.db.query("leads").withSearchIndex("search_leads", (q) => {
      let sq = q.search("searchText", search).eq("workspaceId", workspaceId);
      if (filters.status) sq = sq.eq("status", filters.status);
      if (filters.source) sq = sq.eq("source", filters.source);
      if (filters.service) sq = sq.eq("service", filters.service);
      return sq;
    });
  }

  if (filters.service) {
    const byService = ctx.db
      .query("leads")
      .withIndex("by_workspaceId_and_service_and_createdAt", (q) =>
        q.eq("workspaceId", workspaceId).eq("service", filters.service),
      )
      .order(order);
    const withStatus = filters.status
      ? byService.filter((q) => q.eq(q.field("status"), filters.status!))
      : byService;
    return filters.source
      ? withStatus.filter((q) => q.eq(q.field("source"), filters.source!))
      : withStatus;
  }

  const indexed = filters.status
    ? ctx.db
        .query("leads")
        .withIndex("by_workspaceId_and_status_and_createdAt", (q) =>
          q.eq("workspaceId", workspaceId).eq("status", filters.status!),
        )
        .order(order)
    : ctx.db
        .query("leads")
        .withIndex("by_workspaceId_and_createdAt", (q) =>
          q.eq("workspaceId", workspaceId),
        )
        .order(order);

  return filters.source
    ? indexed.filter((q) => q.eq(q.field("source"), filters.source!))
    : indexed;
}

async function requireWorkspaceLead(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
  leadId: Id<"leads">,
): Promise<Doc<"leads">> {
  const lead = await ctx.db.get(leadId);
  if (!lead || lead.workspaceId !== workspaceId) {
    throw new ConvexError("Lead not found");
  }
  return lead;
}

/** O(log n) pipeline counts per status for the active workspace. */
export const getLeadCounts = query({
  args: {},
  handler: async (ctx) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    const namespace = workspace._id;
    const [total, newCount, contacted, closed] = await Promise.all([
      leadsByStatus.count(ctx, { namespace }),
      leadsByStatus.count(ctx, { namespace, bounds: { prefix: ["new"] } }),
      leadsByStatus.count(ctx, { namespace, bounds: { prefix: ["contacted"] } }),
      leadsByStatus.count(ctx, { namespace, bounds: { prefix: ["closed"] } }),
    ]);
    return { total, new: newCount, contacted, closed };
  },
});

/**
 * Paginated lead list for the active workspace with optional status, source,
 * service, and free-text search filters. Sorted by `createdAt` (`desc` by default)
 * unless a search term is given, in which case results are relevance-ordered.
 */
export const listLeads = query({
  args: {
    ...leadFilterArgs,
    order: v.optional(sortOrderValidator),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    return await buildLeadsQuery(
      ctx,
      workspace._id,
      args,
      args.order ?? "desc",
    ).paginate(args.paginationOpts);
  },
});

/**
 * Manually creates a lead from the dashboard, or updates the existing lead
 * with the same email in this workspace.
 */
export const createOrUpdateLead = mutation({
  args: {
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    notes: v.optional(v.string()),
    ...leadDetailFields,
  },
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceMember(ctx);

    const { name: rawName, email: rawEmail, phone: rawPhone, notes: rawNotes, ...details } =
      args;
    const name = rawName?.trim();
    const email = rawEmail?.trim();
    const phone = rawPhone?.trim();
    if (!name && !email && !phone) {
      throw new ConvexError("Please provide at least one contact field");
    }
    if (email && !EMAIL_PATTERN.test(email)) {
      throw new ConvexError("Please provide a valid email address");
    }
    const problem = findLeadProblem(args);
    if (problem) throw new ConvexError(problem);
    const notes = rawNotes?.trim();
    if (notes && notes.length > MAX_NOTES_LENGTH) {
      throw new ConvexError("Notes must be 5000 characters or fewer");
    }

    return await upsertLead(ctx, {
      workspaceId: workspace._id,
      source: "manual",
      contact: { name, email, phone },
      details,
      ...(notes ? { notes } : {}),
    });
  },
});

/**
 * Imports a batch of prospecting leads. A lead whose email is already in the
 * workspace has its details updated; its status, notes, source, and created
 * date stay as they are. Rows that can't be stored are returned with a reason.
 */
export const importLeads = mutation({
  args: {
    rows: v.array(
      v.object({
        name: v.optional(v.string()),
        email: v.optional(v.string()),
        phone: v.optional(v.string()),
        ...leadDetailFields,
      }),
    ),
  },
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    if (args.rows.length > MAX_IMPORT_ROWS) {
      throw new ConvexError(`Import at most ${MAX_IMPORT_ROWS} rows at a time`);
    }

    let created = 0;
    let updated = 0;
    const skipped: { index: number; reason: string }[] = [];

    for (const [index, { name, email, phone, ...details }] of args.rows.entries()) {
      const reason = findImportProblem({ name, email, phone, ...details });
      if (reason) {
        skipped.push({ index, reason });
        continue;
      }
      const contact = normalizeLeadContact({ name, email, phone });
      const existing = await ctx.db
        .query("leads")
        .withIndex("by_workspaceId_and_email", (q) =>
          q.eq("workspaceId", workspace._id).eq("email", contact.email),
        )
        .first();
      await upsertLead(ctx, {
        workspaceId: workspace._id,
        source: "import",
        contact,
        details,
      });
      if (existing) updated++;
      else created++;
    }

    return { created, updated, skipped };
  },
});

/** Distinct services on the workspace's leads, in alphabetical order. */
export const listLeadServices = query({
  args: {},
  handler: async (ctx) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    const services: string[] = [];
    // Jump from one service to the next in the index, reading one lead each.
    while (services.length < MAX_SERVICES) {
      const previous = services.at(-1) ?? "";
      const next = await ctx.db
        .query("leads")
        .withIndex("by_workspaceId_and_service_and_createdAt", (q) =>
          q.eq("workspaceId", workspace._id).gt("service", previous),
        )
        .first();
      if (!next?.service) break;
      services.push(next.service);
    }
    return services;
  },
});

/** Saves a lead's notes; blank text clears them. */
export const updateLeadNotes = mutation({
  args: { leadId: v.id("leads"), notes: v.string() },
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    const lead = await requireWorkspaceLead(ctx, workspace._id, args.leadId);
    const notes = args.notes.trim();
    if (notes.length > MAX_NOTES_LENGTH) {
      throw new ConvexError(`Notes must be ${MAX_NOTES_LENGTH} characters or fewer`);
    }
    await ctx.db.patch(lead._id, {
      notes: notes || undefined,
      updatedAt: Date.now(),
    });
    return null;
  },
});

/** Moves a lead through the `new` -> `contacted` -> `closed` pipeline. */
export const updateLeadStatus = mutation({
  args: {
    leadId: v.id("leads"),
    status: leadStatusValidator,
  },
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    const lead = await requireWorkspaceLead(ctx, workspace._id, args.leadId);
    if (lead.status === args.status) return null;

    await ctx.db.patch(lead._id, { status: args.status, updatedAt: Date.now() });
    const updated = await ctx.db.get(lead._id);
    if (updated) {
      await syncLeadUpdate(ctx, lead, updated);
    }
    return null;
  },
});

/**
 * Marks an outreach step done now, or clears it. A step already done keeps its
 * date. Marking any step on a `new` lead moves it to `contacted`.
 */
export const setOutreachStep = mutation({
  args: {
    leadId: v.id("leads"),
    step: outreachStepValidator,
    done: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    const lead = await requireWorkspaceLead(ctx, workspace._id, args.leadId);
    if ((lead.outreach?.[args.step] !== undefined) === args.done) return null;

    const now = Date.now();
    await ctx.db.patch(lead._id, {
      outreach: { ...lead.outreach, [args.step]: args.done ? now : undefined },
      ...(args.done && lead.status === "new"
        ? { status: "contacted" as const }
        : {}),
      updatedAt: now,
    });
    const updated = await ctx.db.get(lead._id);
    if (updated) {
      await syncLeadUpdate(ctx, lead, updated);
    }
    return null;
  },
});

function isCalendarDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Sets a lead's next follow-up day or outcome; `null` clears a value. */
export const updateLeadTracking = mutation({
  args: {
    leadId: v.id("leads"),
    nextFollowUp: v.optional(v.union(v.string(), v.null())),
    outcome: v.optional(v.union(leadOutcomeValidator, v.null())),
  },
  handler: async (ctx, { leadId, nextFollowUp, outcome }) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    const lead = await requireWorkspaceLead(ctx, workspace._id, leadId);
    if (nextFollowUp && !isCalendarDay(nextFollowUp)) {
      throw new ConvexError("Please provide a valid date");
    }
    await ctx.db.patch(lead._id, {
      ...(nextFollowUp !== undefined
        ? { nextFollowUp: nextFollowUp || undefined }
        : {}),
      ...(outcome !== undefined ? { outcome: outcome ?? undefined } : {}),
      updatedAt: Date.now(),
    });
    return null;
  },
});

function csvDate(timestamp: number | undefined): string {
  return csvCell(timestamp && new Date(timestamp).toISOString());
}

const CSV_HEADER = [
  "Name",
  "Email",
  "Phone",
  "Status",
  "Source",
  "Notes",
  "Created At",
  "Updated At",
  "Lead ID",
  "Conversation ID",
  "Service",
  "Fit Score",
  "Category",
  "Website",
  "Address",
  "Reason",
  "First Line",
  "Contact Route",
  "Found On",
  "Post URL",
  "Author",
  "Email Sent",
  "DM Sent",
  "First Follow-up",
  "Second Follow-up",
  "Replied",
  "Call Booked",
  "Next Follow-up",
  "Outcome",
];

/**
 * Exports the workspace's leads (respecting the current filters) as a CSV
 * string. Bounded to `MAX_EXPORT_ROWS`; `truncated` signals the cap was hit.
 */
export const exportLeadsCsv = query({
  args: leadFilterArgs,
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    const limit = args.search?.trim() ? MAX_SEARCH_EXPORT_ROWS : MAX_EXPORT_ROWS;
    const rows = await buildLeadsQuery(ctx, workspace._id, args, "desc").take(
      limit + 1,
    );
    const truncated = rows.length > limit;
    const leads = truncated ? rows.slice(0, limit) : rows;

    const lines = [CSV_HEADER.join(",")];
    for (const lead of leads) {
      lines.push(
        [
          csvCell(lead.name),
          csvCell(lead.email),
          csvCell(lead.phone),
          csvCell(lead.status),
          csvCell(lead.source),
          csvCell(lead.notes),
          csvCell(new Date(lead.createdAt).toISOString()),
          csvCell(new Date(lead.updatedAt).toISOString()),
          csvCell(lead._id),
          csvCell(lead.conversationId),
          csvCell(lead.service),
          csvCell(lead.fitScore),
          csvCell(lead.category),
          csvCell(lead.website),
          csvCell(lead.address),
          csvCell(lead.reason),
          csvCell(lead.firstLine),
          csvCell(lead.contactRoute),
          csvCell(lead.foundOn),
          csvCell(lead.postUrl),
          csvCell(lead.author),
          csvDate(lead.outreach?.emailSent),
          csvDate(lead.outreach?.dmSent),
          csvDate(lead.outreach?.firstFollowUp),
          csvDate(lead.outreach?.secondFollowUp),
          csvDate(lead.outreach?.replied),
          csvDate(lead.outreach?.callBooked),
          csvCell(lead.nextFollowUp),
          csvCell(lead.outcome),
        ].join(","),
      );
    }

    return {
      csv: lines.join("\r\n"),
      rowCount: leads.length,
      truncated,
    };
  },
});

/**
 * One-off backfill populating `searchText` on leads created before search was
 * introduced. Processes a batch per run and reschedules itself until done.
 * Run with: `npx convex run leads:backfillLeadSearchText`.
 */
export const backfillLeadSearchText = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, args) => {
    const page = await ctx.db
      .query("leads")
      .paginate({ numItems: 200, cursor: args.cursor ?? null });
    for (const lead of page.page) {
      if (lead.searchText === undefined) {
        await ctx.db.patch(lead._id, { searchText: buildLeadSearchText(lead) });
      }
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.leads.backfillLeadSearchText, {
        cursor: page.continueCursor,
      });
    }
    return null;
  },
});
