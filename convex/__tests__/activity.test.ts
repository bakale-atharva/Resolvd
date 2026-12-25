import { register as registerAgent } from "@convex-dev/agent/test";
import { register as registerAggregate } from "@convex-dev/aggregate/test";
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../_generated/api";
import schema from "../schema";

const modules = (
  import.meta as unknown as {
    glob: (pattern: string) => Record<string, () => Promise<unknown>>;
  }
).glob("../**/*.ts");

const HALF_HOUR = 30 * 60 * 1000;

function identity(org: string) {
  return {
    tokenIdentifier: `https://clerk.example.com|user_${org}`,
    subject: `user_${org}`,
    name: "Pat",
    email: "pat@example.com",
    org_id: org,
    org_role: "org:admin",
  };
}

describe("weekly activity", () => {
  it("counts conversations and captured leads by half hour, without imports or other workspaces", async () => {
    const t = convexTest(schema, modules);
    registerAgent(t, "agent");
    registerRateLimiter(t, "rateLimiter");
    for (const name of [
      "articlesByWorkspace",
      "kbSourcesByType",
      "conversationsByUnread",
      "conversationsByAssignee",
      "leadsByStatus",
    ]) {
      registerAggregate(t, name);
    }
    const admin = t.withIdentity(identity("org_a"));
    const other = t.withIdentity(identity("org_b"));
    const workspaceId = await admin.mutation(api.workspaces.provisionWorkspace, {
      name: "A",
    });
    await other.mutation(api.workspaces.provisionWorkspace, { name: "B" });

    await t.mutation(api.widget.startOrResumeVisitorSession, {
      workspaceId,
      visitorSessionId: "v1",
    });
    const oldLead = await admin.mutation(api.leads.createOrUpdateLead, {
      name: "Too old",
    });
    await t.run((ctx) =>
      ctx.db.patch(oldLead, { createdAt: Date.now() - 8 * 24 * 60 * 60 * 1000 }),
    );
    await admin.mutation(api.leads.createOrUpdateLead, { name: "Captured" });
    await admin.mutation(api.leads.importLeads, {
      rows: [{ email: "a@a.example" }, { email: "b@b.example" }],
    });
    await other.mutation(api.leads.createOrUpdateLead, { name: "Elsewhere" });

    const end = Math.ceil((Date.now() + 1) / HALF_HOUR) * HALF_HOUR;
    const result = await admin.query(api.activity.getWeeklyActivity, { end });

    expect(result.conversations).toHaveLength(336);
    expect(result.leads).toHaveLength(336);
    expect(result.conversations.at(-1)).toBe(1);
    expect(result.leads.at(-1)).toBe(1);
    const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
    expect(sum(result.conversations)).toBe(1);
    expect(sum(result.leads)).toBe(1);
  });
});
