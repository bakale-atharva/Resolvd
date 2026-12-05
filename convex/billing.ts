import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, query } from "./_generated/server";
import {
  articlesByWorkspace,
  countKbItems,
  kbSourcesByType,
} from "./lib/aggregates";
import { requireWorkspaceMember } from "./lib/auth";
import {
  PLANS,
  getPlan,
  planTierFromSlug,
  subscriptionStatusFromClerk,
  usagePeriod,
} from "./lib/plans";
import { countSeats, getUsageMeter } from "./lib/quota";

const BACKFILL_BATCH_SIZE = 100;

/**
 * Plan, entitlements, and current usage for the caller's workspace. `now` is
 * supplied by the client because queries must not read the wall clock; it only
 * selects which monthly meter to display.
 */
export const getUsageAndPlan = query({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    const plan = getPlan(workspace);
    const period = usagePeriod(args.now);

    const [meter, seats, kbItems] = await Promise.all([
      getUsageMeter(ctx, workspace._id, period),
      countSeats(ctx, workspace._id),
      countKbItems(ctx, workspace._id),
    ]);

    return {
      workspaceId: workspace._id,
      planTier: plan.tier,
      planName: plan.name,
      subscribedTier: workspace.planTier,
      subscriptionStatus: workspace.subscriptionStatus,
      billingPlanSlug: workspace.billingPlanSlug ?? null,
      period,
      features: {
        removeBranding: plan.removeBranding,
        customCss: plan.customCss,
      },
      usage: {
        aiMessages: { used: meter?.aiMessages ?? 0, limit: plan.aiMessagesPerMonth },
        seats: { used: seats, limit: plan.seats },
        kbItems: { used: kbItems, limit: plan.kbItems },
        crawlPagesPerJob: { limit: plan.crawlPagesPerJob },
      },
      meters: {
        kbDocumentsIngested: meter?.kbDocuments ?? 0,
        crawlPagesIndexed: meter?.crawlPages ?? 0,
      },
    };
  },
});

/** Static plan catalogue for pricing and upgrade UI. */
export const listPlans = query({
  args: {},
  handler: async () => {
    return [PLANS.free, PLANS.pro, PLANS.scale];
  },
});

/**
 * Applies a Clerk Billing `subscription.*` webhook to the matching workspace.
 * Events older than the last applied one are ignored so out-of-order
 * deliveries and replays cannot roll a plan back.
 */
export const syncSubscriptionFromWebhook = internalMutation({
  args: {
    clerkOrgId: v.string(),
    subscriptionId: v.optional(v.string()),
    planSlug: v.optional(v.string()),
    status: v.optional(v.string()),
    eventUpdatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const workspace = await ctx.db
      .query("workspaces")
      .withIndex("by_clerkOrgId", (q) => q.eq("clerkOrgId", args.clerkOrgId))
      .unique();

    if (!workspace) {
      console.warn(`Billing webhook for unknown organization ${args.clerkOrgId}`);
      return { applied: false as const, reason: "unknown_workspace" as const };
    }

    if (
      workspace.billingUpdatedAt !== undefined &&
      args.eventUpdatedAt < workspace.billingUpdatedAt
    ) {
      return { applied: false as const, reason: "stale_event" as const };
    }

    const planTier = planTierFromSlug(args.planSlug);
    const subscriptionStatus = subscriptionStatusFromClerk(args.status);
    const now = Date.now();

    await ctx.db.patch(workspace._id, {
      planTier,
      subscriptionStatus,
      billingPlanSlug: args.planSlug,
      clerkSubscriptionId: args.subscriptionId ?? workspace.clerkSubscriptionId,
      billingUpdatedAt: args.eventUpdatedAt,
      updatedAt: now,
    });

    // Downgrades lose paid-only widget features immediately.
    const nextPlan = getPlan({ planTier, subscriptionStatus });
    if (!nextPlan.removeBranding) {
      const config = await ctx.db
        .query("widgetConfigs")
        .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspace._id))
        .unique();
      if (config?.hideBranding) {
        await ctx.db.patch(config._id, { hideBranding: false, updatedAt: now });
      }
    }

    return { applied: true as const, planTier, subscriptionStatus };
  },
});

/**
 * One-off backfill of the KB quota aggregates for rows created before Phase 6.
 * Run with `npx convex run billing:backfillKbAggregates '{"table":"articles"}'`
 * and again with `"kbSources"`. Idempotent; self-schedules until done.
 */
export const backfillKbAggregates = internalMutation({
  args: {
    table: v.union(v.literal("articles"), v.literal("kbSources")),
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const paginationOpts = { numItems: BACKFILL_BATCH_SIZE, cursor: args.cursor ?? null };

    let isDone: boolean;
    let continueCursor: string;
    let processed: number;

    if (args.table === "articles") {
      const page = await ctx.db.query("articles").paginate(paginationOpts);
      for (const doc of page.page) {
        await articlesByWorkspace.insertIfDoesNotExist(ctx, doc);
      }
      ({ isDone, continueCursor } = page);
      processed = page.page.length;
    } else {
      const page = await ctx.db.query("kbSources").paginate(paginationOpts);
      for (const doc of page.page) {
        await kbSourcesByType.insertIfDoesNotExist(ctx, doc);
      }
      ({ isDone, continueCursor } = page);
      processed = page.page.length;
    }

    if (!isDone) {
      await ctx.scheduler.runAfter(0, internal.billing.backfillKbAggregates, {
        table: args.table,
        cursor: continueCursor,
      });
    }

    return { processed, isDone };
  },
});
