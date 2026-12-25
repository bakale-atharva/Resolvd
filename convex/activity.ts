import { v } from "convex/values";
import { query } from "./_generated/server";
import { requireWorkspaceMember } from "./lib/auth";

const BUCKET_MS = 30 * 60 * 1000;
const BUCKETS = 7 * 48;
/** Safety cap on the rows one activity read scans per table. */
const MAX_ROWS = 4000;

function toBuckets(times: number[], start: number): number[] {
  const buckets = new Array<number>(BUCKETS).fill(0);
  for (const time of times) {
    const index = Math.floor((time - start) / BUCKET_MS);
    if (index >= 0 && index < BUCKETS) buckets[index]++;
  }
  return buckets;
}

/**
 * Conversations started and leads captured per half hour over the seven days
 * before `end`. Imported leads are left out: they aren't customer activity.
 */
export const getWeeklyActivity = query({
  args: { end: v.number() },
  handler: async (ctx, { end }) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    const start = end - BUCKETS * BUCKET_MS;
    const [conversations, leads] = await Promise.all([
      ctx.db
        .query("conversations")
        .withIndex("by_workspaceId_and_createdAt", (q) =>
          q
            .eq("workspaceId", workspace._id)
            .gte("createdAt", start)
            .lt("createdAt", end),
        )
        .order("desc")
        .take(MAX_ROWS),
      ctx.db
        .query("leads")
        .withIndex("by_workspaceId_and_createdAt", (q) =>
          q
            .eq("workspaceId", workspace._id)
            .gte("createdAt", start)
            .lt("createdAt", end),
        )
        .order("desc")
        .filter((q) => q.neq(q.field("source"), "import"))
        .take(MAX_ROWS),
    ]);
    return {
      conversations: toBuckets(
        conversations.map((c) => c.createdAt),
        start,
      ),
      leads: toBuckets(
        leads.map((l) => l.createdAt),
        start,
      ),
    };
  },
});
