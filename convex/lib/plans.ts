import type { Doc } from "../_generated/dataModel";

export type PlanTier = "free" | "pro" | "scale";

export type SubscriptionStatus = Doc<"workspaces">["subscriptionStatus"];

export type QuotaResource = "aiMessages" | "seats" | "kbItems" | "crawlPagesPerJob";

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  /** AI replies per calendar month (UTC). */
  aiMessagesPerMonth: number;
  /** Synced team members. `null` means unlimited. */
  seats: number | null;
  /** Helpdesk articles + uploaded documents combined. */
  kbItems: number;
  /** Max pages a single website crawl job may index. */
  crawlPagesPerJob: number;
  removeBranding: boolean;
  customCss: boolean;
}

export const PLANS: Record<PlanTier, PlanDefinition> = {
  free: {
    tier: "free",
    name: "Free",
    aiMessagesPerMonth: 100,
    seats: 2,
    kbItems: 10,
    crawlPagesPerJob: 10,
    removeBranding: false,
    customCss: false,
  },
  pro: {
    tier: "pro",
    name: "Pro",
    aiMessagesPerMonth: 2_500,
    seats: 10,
    kbItems: 100,
    crawlPagesPerJob: 100,
    removeBranding: true,
    customCss: true,
  },
  scale: {
    tier: "scale",
    name: "Scale",
    aiMessagesPerMonth: 25_000,
    seats: null,
    kbItems: 1_000,
    crawlPagesPerJob: 1_000,
    removeBranding: true,
    customCss: true,
  },
};

export const QUOTA_LABELS: Record<QuotaResource, string> = {
  aiMessages: "AI messages this month",
  seats: "team seats",
  kbItems: "knowledge base documents & articles",
  crawlPagesPerJob: "pages per website crawl",
};

/**
 * The tier a workspace is entitled to right now. A canceled subscription falls
 * back to Free; `past_due` keeps paid limits during Clerk's grace period.
 */
export function effectivePlanTier(
  workspace: Pick<Doc<"workspaces">, "planTier" | "subscriptionStatus">,
): PlanTier {
  if (workspace.subscriptionStatus === "canceled") return "free";
  return workspace.planTier;
}

export function getPlan(
  workspace: Pick<Doc<"workspaces">, "planTier" | "subscriptionStatus">,
): PlanDefinition {
  return PLANS[effectivePlanTier(workspace)];
}

export function planLimit(plan: PlanDefinition, resource: QuotaResource): number | null {
  switch (resource) {
    case "aiMessages":
      return plan.aiMessagesPerMonth;
    case "seats":
      return plan.seats;
    case "kbItems":
      return plan.kbItems;
    case "crawlPagesPerJob":
      return plan.crawlPagesPerJob;
  }
}

/** Calendar month bucket (UTC) used to key `usageMeters`, e.g. "2026-12". */
export function usagePeriod(now: number): string {
  const date = new Date(now);
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${date.getUTCFullYear()}-${month}`;
}

/**
 * Maps a Clerk Billing plan slug to a Resolvd tier. Clerk's default org plan
 * is `free_org`; paid plans are expected to contain `pro` or `scale`.
 */
export function planTierFromSlug(slug: string | undefined): PlanTier {
  const normalized = slug?.toLowerCase() ?? "";
  if (normalized.includes("scale")) return "scale";
  if (normalized.includes("pro")) return "pro";
  return "free";
}

const TIER_RANK: Record<PlanTier, number> = { free: 0, pro: 1, scale: 2 };
const ENTITLED_ITEM_STATUSES = new Set(["active", "past_due"]);

/**
 * A Clerk subscription can hold several items over time (e.g. an ended
 * `free_org` item next to an active `pro` item). Picks the slug of the
 * highest-tier item that currently grants access, or `undefined` for Free.
 */
export function selectEntitledPlanSlug(
  items: ReadonlyArray<{ status?: string; slug?: string }>,
): string | undefined {
  let best: { slug: string; rank: number } | undefined;
  for (const item of items) {
    if (!item.slug || !item.status || !ENTITLED_ITEM_STATUSES.has(item.status)) continue;
    const rank = TIER_RANK[planTierFromSlug(item.slug)];
    if (!best || rank > best.rank) best = { slug: item.slug, rank };
  }
  return best?.slug;
}

/** Maps Clerk's snake_case subscription statuses onto the workspace union. */
export function subscriptionStatusFromClerk(status: string | undefined): SubscriptionStatus {
  switch (status) {
    case "past_due":
      return "past_due";
    case "canceled":
    case "ended":
    case "expired":
    case "abandoned":
      return "canceled";
    case "upcoming":
    case "incomplete":
      return "trialing";
    default:
      return "active";
  }
}

export function quotaExceededMessage(
  plan: PlanDefinition,
  resource: QuotaResource,
  limit: number,
): string {
  const upgrade = plan.tier === "scale" ? "Contact us to raise it." : "Upgrade your plan to get more.";
  return `Plan limit reached: the ${plan.name} plan includes ${limit.toLocaleString("en-US")} ${QUOTA_LABELS[resource]}. ${upgrade}`;
}
