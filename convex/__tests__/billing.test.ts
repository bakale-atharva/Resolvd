import { register as registerAgent } from "@convex-dev/agent/test";
import { register as registerAggregate } from "@convex-dev/aggregate/test";
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../_generated/api";
import { articlesByWorkspace } from "../lib/aggregates";
import schema from "../schema";

const modules = (
  import.meta as unknown as {
    glob: (pattern: string) => Record<string, () => Promise<unknown>>;
  }
).glob("../**/*.ts");

function createTestHarness() {
  const t = convexTest(schema, modules);
  registerAgent(t, "agent");
  registerRateLimiter(t, "rateLimiter");
  registerAggregate(t, "articlesByWorkspace");
  registerAggregate(t, "kbSourcesByType");
  registerAggregate(t, "conversationsByUnread");
  registerAggregate(t, "conversationsByAssignee");
  registerAggregate(t, "leadsByStatus");
  return t;
}

function asOrgAdmin(userId: string, orgId: string) {
  return {
    tokenIdentifier: `https://clerk.example.com|${userId}`,
    subject: userId,
    name: "Billing Admin",
    email: `${userId}@example.com`,
    org_id: orgId,
    org_role: "org:admin",
  };
}

describe("Billing, Plan Quotas & Webhook Sync (Phase 6)", () => {
  it("returns Free plan usage and syncs upgrades/downgrades via Clerk billing webhooks", async () => {
    const t = createTestHarness();
    const admin = t.withIdentity(asOrgAdmin("admin_1", "org_bill_1"));

    const workspaceId = await admin.mutation(api.workspaces.provisionWorkspace, {
      name: "Billing Corp",
    });

    const initial = await admin.query(api.billing.getUsageAndPlan, {
      now: Date.UTC(2026, 11, 5),
    });
    expect(initial.planTier).toBe("free");
    expect(initial.usage.aiMessages).toEqual({ used: 0, limit: 100 });
    expect(initial.usage.seats).toEqual({ used: 1, limit: 2 });
    expect(initial.usage.kbItems).toEqual({ used: 0, limit: 10 });
    expect(initial.usage.crawlPagesPerJob).toEqual({ limit: 10 });
    expect(initial.features.removeBranding).toBe(false);

    // Upgrade to Pro via webhook
    const upgradeRes = await t.mutation(internal.billing.syncSubscriptionFromWebhook, {
      clerkOrgId: "org_bill_1",
      subscriptionId: "sub_pro_1",
      planSlug: "pro_org",
      status: "active",
      eventUpdatedAt: 2000,
    });
    expect(upgradeRes).toEqual({
      applied: true,
      planTier: "pro",
      subscriptionStatus: "active",
    });

    const proUsage = await admin.query(api.billing.getUsageAndPlan, {
      now: Date.UTC(2026, 11, 5),
    });
    expect(proUsage.planTier).toBe("pro");
    expect(proUsage.usage.aiMessages.limit).toBe(2500);
    expect(proUsage.usage.kbItems.limit).toBe(100);
    expect(proUsage.features.removeBranding).toBe(true);

    // Enable hideBranding while on Pro
    await admin.mutation(api.widgetConfig.updateWidgetConfig, {
      settings: {
        primaryColor: "#14532d",
        backgroundColor: "#ffffff",
        textColor: "#111827",
        borderRadius: 16,
        marginBottom: 20,
        marginSide: 20,
        position: "bottom-right",
        title: "Support",
        subtitle: "Ask us",
        soundEnabled: true,
        proactiveEnabled: false,
        proactiveDelaySeconds: 8,
        proactiveMessage: "Need help?",
        leadGateEnabled: false,
        leadGateFields: { name: true, email: true, phone: false },
        faqs: [],
        hideBranding: true,
      },
    });

    // Stale webhook (eventUpdatedAt < 2000) is ignored
    const staleRes = await t.mutation(internal.billing.syncSubscriptionFromWebhook, {
      clerkOrgId: "org_bill_1",
      planSlug: "free_org",
      status: "canceled",
      eventUpdatedAt: 1000,
    });
    expect(staleRes).toEqual({ applied: false, reason: "stale_event" });

    // Downgrade / cancel resets hideBranding to false
    await t.mutation(internal.billing.syncSubscriptionFromWebhook, {
      clerkOrgId: "org_bill_1",
      planSlug: "free_org",
      status: "canceled",
      eventUpdatedAt: 3000,
    });

    const configAfterDowngrade = await t.query(api.widget.getPublicWidgetConfig, {
      workspaceId,
    });
    expect(configAfterDowngrade?.hideBranding).toBe(false);
  });

  it("enforces Free plan KB item cap (10 items) and crawl page cap (10 pages/job)", async () => {
    const t = createTestHarness();
    const admin = t.withIdentity(asOrgAdmin("admin_kb", "org_bill_kb"));

    const workspaceId = await admin.mutation(api.workspaces.provisionWorkspace, {
      name: "KB Cap Corp",
    });

    // Seed 10 articles directly so we test the plan quota cap without tripping
    // the 10-token kbWrite burst rate limiter first.
    await t.run(async (ctx) => {
      const now = Date.now();
      for (let i = 1; i <= 10; i++) {
        const id = await ctx.db.insert("articles", {
          workspaceId,
          title: `Article ${i}`,
          slug: `article-${i}`,
          category: "General",
          contentMarkdown: `Content ${i}`,
          isPopular: false,
          isPublished: false,
          createdAt: now,
          updatedAt: now,
        });
        const doc = await ctx.db.get(id);
        if (doc) {
          await articlesByWorkspace.insertIfDoesNotExist(ctx, doc);
        }
      }
    });

    // 11th KB item is rejected with Plan limit reached
    await expect(
      admin.mutation(api.articles.createArticle, {
        title: "Article 11",
        category: "General",
        contentMarkdown: "Over cap",
        isPopular: false,
        isPublished: false,
      }),
    ).rejects.toThrow(/Plan limit reached/);

    // Crawl requesting > 10 pages on Free plan is rejected
    await expect(
      admin.mutation(api.crawler.startWebsiteCrawl, {
        url: "https://example.com",
        maxPages: 25,
        maxDepth: 2,
      }),
    ).rejects.toThrow(/Plan limit reached/);
  });

  it("falls back to human mode when monthly AI message quota is exhausted", async () => {
    const t = createTestHarness();
    const admin = t.withIdentity(asOrgAdmin("admin_ai", "org_bill_ai"));

    const workspaceId = await admin.mutation(api.workspaces.provisionWorkspace, {
      name: "AI Cap Corp",
    });

    // Seed current month's usageMeter at Free limit (100)
    const now = Date.now();
    const d = new Date(now);
    const period = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    await t.run(async (ctx) => {
      await ctx.db.insert("usageMeters", {
        workspaceId,
        period,
        aiMessages: 100,
        kbDocuments: 0,
        crawlPages: 0,
        updatedAt: now,
      });
    });

    const session = await t.mutation(api.widget.startOrResumeVisitorSession, {
      workspaceId,
      visitorSessionId: "vis_quota_1",
    });
    expect(session.mode).toBe("ai");

    // Sending a visitor message when AI quota is exhausted succeeds and switches to human mode
    await t.mutation(api.widget.sendVisitorMessage, {
      workspaceId,
      conversationId: session.conversationId,
      visitorSessionId: "vis_quota_1",
      message: "Hello, can someone help?",
    });

    const status = await t.query(api.widget.getWidgetConversationStatus, {
      workspaceId,
      conversationId: session.conversationId,
      visitorSessionId: "vis_quota_1",
    });
    expect(status?.mode).toBe("human");

    const usage = await admin.query(api.billing.getUsageAndPlan, { now });
    expect(usage.usage.aiMessages.used).toBe(100);
  });
});
