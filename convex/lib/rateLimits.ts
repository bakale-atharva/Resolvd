import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError } from "convex/values";
import { components } from "../_generated/api";
import type { MutationCtx } from "../_generated/server";

/**
 * Burst throttles. Monthly plan quotas live in `lib/quota.ts`; these limits
 * protect against abuse and runaway clients regardless of plan.
 */
export const rateLimiter = new RateLimiter(components.rateLimiter, {
  // Public widget: per visitor session (key: `${workspaceId}:${sessionId}`).
  visitorMessage: { kind: "token bucket", rate: 10, period: MINUTE, capacity: 5 },
  // Public widget: AI replies a single workspace may trigger (key: workspaceId).
  workspaceAiMessage: { kind: "token bucket", rate: 60, period: MINUTE, capacity: 30 },
  // Public widget: new conversations per workspace (key: workspaceId).
  visitorSessionStart: { kind: "token bucket", rate: 30, period: MINUTE, capacity: 15 },
  // Dashboard: KB writes per workspace (key: workspaceId).
  kbWrite: { kind: "token bucket", rate: 30, period: MINUTE, capacity: 10 },
  // Dashboard: AI lead analyses per workspace (key: workspaceId).
  leadAnalysis: { kind: "token bucket", rate: 20, period: MINUTE, capacity: 10 },
  // Dashboard: crawl jobs per workspace (key: workspaceId).
  crawlStart: { kind: "fixed window", rate: 10, period: HOUR },
});

export type RateLimitName = keyof NonNullable<typeof rateLimiter.limits>;

/**
 * Consumes one token, throwing a readable `ConvexError` string (the UI renders
 * `String(err.data)`) when the limit is exceeded.
 */
export async function enforceRateLimit(
  ctx: MutationCtx,
  name: RateLimitName,
  key: string,
): Promise<void> {
  const status = await rateLimiter.limit(ctx, name, { key });
  if (!status.ok) {
    const seconds = Math.max(1, Math.ceil(status.retryAfter / 1000));
    throw new ConvexError(
      `Too many requests. Please try again in ${seconds} second${seconds === 1 ? "" : "s"}.`,
    );
  }
}
