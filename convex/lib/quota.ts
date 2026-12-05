import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { countKbItems } from "./aggregates";
import {
  getPlan,
  planLimit,
  quotaExceededMessage,
  usagePeriod,
  type PlanDefinition,
  type QuotaResource,
} from "./plans";

type MeteredField = "aiMessages" | "kbDocuments" | "crawlPages";

/** Upper bound on membership rows read when counting seats. */
const SEAT_COUNT_SCAN_LIMIT = 500;

export async function getUsageMeter(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
  period: string,
): Promise<Doc<"usageMeters"> | null> {
  return await ctx.db
    .query("usageMeters")
    .withIndex("by_workspaceId_and_period", (q) =>
      q.eq("workspaceId", workspaceId).eq("period", period),
    )
    .unique();
}

/**
 * Adds `amount` to this month's meter, creating the row on first use. Runs in
 * the caller's transaction, so a concurrent increment retries via OCC instead
 * of losing a count.
 */
export async function incrementUsageMeter(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  field: MeteredField,
  amount = 1,
  now = Date.now(),
): Promise<void> {
  const period = usagePeriod(now);
  const meter = await getUsageMeter(ctx, workspaceId, period);
  if (meter) {
    await ctx.db.patch(meter._id, { [field]: meter[field] + amount, updatedAt: now });
    return;
  }
  await ctx.db.insert("usageMeters", {
    workspaceId,
    period,
    aiMessages: 0,
    kbDocuments: 0,
    crawlPages: 0,
    [field]: amount,
    updatedAt: now,
  });
}

export async function countSeats(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
): Promise<number> {
  const members = await ctx.db
    .query("memberships")
    .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
    .take(SEAT_COUNT_SCAN_LIMIT);
  return members.length;
}

/**
 * Current consumption for a quota. `crawlPagesPerJob` is a per-job cap rather
 * than a running total, so it always reports 0 used.
 */
export async function getQuotaUsage(
  ctx: QueryCtx,
  workspace: Doc<"workspaces">,
  resource: QuotaResource,
  now = Date.now(),
): Promise<number> {
  switch (resource) {
    case "aiMessages": {
      const meter = await getUsageMeter(ctx, workspace._id, usagePeriod(now));
      return meter?.aiMessages ?? 0;
    }
    case "seats":
      return await countSeats(ctx, workspace._id);
    case "kbItems":
      return await countKbItems(ctx, workspace._id);
    case "crawlPagesPerJob":
      return 0;
  }
}

export interface QuotaCheck {
  ok: boolean;
  plan: PlanDefinition;
  used: number;
  limit: number | null;
}

/** Non-throwing quota check: would adding `amount` stay within the plan? */
export async function checkQuota(
  ctx: QueryCtx,
  workspace: Doc<"workspaces">,
  resource: QuotaResource,
  amount = 1,
  now = Date.now(),
): Promise<QuotaCheck> {
  const plan = getPlan(workspace);
  const limit = planLimit(plan, resource);
  const used = await getQuotaUsage(ctx, workspace, resource, now);
  const ok = limit === null || used + amount <= limit;
  return { ok, plan, used, limit };
}

/**
 * Throws a readable `ConvexError` when adding `amount` of `resource` would
 * exceed the workspace's effective plan.
 */
export async function assertQuotaAvailable(
  ctx: QueryCtx,
  workspace: Doc<"workspaces">,
  resource: QuotaResource,
  amount = 1,
  now = Date.now(),
): Promise<QuotaCheck> {
  const check = await checkQuota(ctx, workspace, resource, amount, now);
  if (!check.ok && check.limit !== null) {
    throw new ConvexError(quotaExceededMessage(check.plan, resource, check.limit));
  }
  return check;
}

/**
 * Resolves the page budget for a crawl job. Throws when the caller explicitly
 * asks for more than the plan's per-job cap; the default is clamped to it.
 */
export function resolveCrawlPageBudget(
  workspace: Doc<"workspaces">,
  requested: number | undefined,
  fallback = 15,
): number {
  const plan = getPlan(workspace);
  const cap = plan.crawlPagesPerJob;
  if (requested === undefined) {
    return Math.min(fallback, cap);
  }
  const value = Math.max(Math.floor(requested), 1);
  if (value > cap) {
    throw new ConvexError(quotaExceededMessage(plan, "crawlPagesPerJob", cap));
  }
  return value;
}
