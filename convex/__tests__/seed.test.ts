import { register as registerAgent } from "@convex-dev/agent/test";
import { register as registerAggregate } from "@convex-dev/aggregate/test";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../_generated/api";
import schema from "../schema";

const modules = (
  import.meta as unknown as {
    glob: (pattern: string) => Record<string, () => Promise<unknown>>;
  }
).glob("../**/*.ts");

function registerAllAggregates(t: ReturnType<typeof convexTest>) {
  registerAggregate(t, "articlesByWorkspace");
  registerAggregate(t, "kbSourcesByType");
  registerAggregate(t, "conversationsByUnread");
  registerAggregate(t, "conversationsByAssignee");
  registerAggregate(t, "leadsByStatus");
}

function asOrgUser(
  userId: string,
  orgId: string,
  role: "org:admin" | "org:member",
) {
  return {
    tokenIdentifier: `https://clerk.example.com|${userId}`,
    subject: userId,
    name: role === "org:admin" ? "Admin User" : "Member User",
    email: `${userId}@example.com`,
    org_id: orgId,
    org_role: role,
  };
}

describe("Demo Workspace Seeder & Install Ping", () => {
  it("idempotently seeds demo workspace, articles, widget config, conversations, and leads", async () => {
    const t = convexTest(schema, modules);
    registerAgent(t, "agent");
    registerAllAggregates(t);

    expect(await t.query(api.seed.getDemoWorkspace, {})).toBeNull();

    const first = await t.mutation(internal.seed.seedDemoWorkspace, {
      skipRagSync: true,
    });
    expect(first.alreadySeeded).toBe(false);
    expect(first.seededArticles).toBe(4);
    expect(first.seededConversations).toBe(2);

    const demo = await t.query(api.seed.getDemoWorkspace, {});
    expect(demo).not.toBeNull();
    expect(demo?.workspaceId).toBe(first.workspaceId);
    expect(demo?.slug).toBe("resolvd-demo");

    const widgetConfig = await t.query(api.widget.getPublicWidgetConfig, {
      workspaceId: first.workspaceId,
    });
    expect(widgetConfig?.title).toBe("Resolvd Assistant");
    expect(widgetConfig?.faqs.length).toBeGreaterThan(0);

    const publicArticles = await t.query(api.widget.searchPublicArticles, {
      workspaceId: first.workspaceId,
    });
    expect(publicArticles).toHaveLength(4);

    // Second run must be a no-op
    const second = await t.mutation(internal.seed.seedDemoWorkspace, {
      skipRagSync: true,
    });
    expect(second.alreadySeeded).toBe(true);
    expect(second.workspaceId).toBe(first.workspaceId);
    expect(second.seededArticles).toBe(0);
    expect(second.seededConversations).toBe(0);
  });

  it("seeds sample data into an existing Clerk organization workspace when clerkOrgId is passed", async () => {
    const t = convexTest(schema, modules);
    registerAgent(t, "agent");
    registerAllAggregates(t);

    const admin = t.withIdentity(asOrgUser("admin_org", "org_custom_123", "org:admin"));
    const existingWorkspaceId = await admin.mutation(
      api.workspaces.provisionWorkspace,
      { name: "My Existing Org" },
    );

    const result = await t.mutation(internal.seed.seedDemoWorkspace, {
      clerkOrgId: "org_custom_123",
      skipRagSync: true,
    });

    expect(result.workspaceId).toBe(existingWorkspaceId);
    expect(result.alreadySeeded).toBe(true);
    expect(result.seededArticles).toBe(4);
    expect(result.seededConversations).toBe(2);
  });

  it("records widget installation pings and gates install status to org:admin", async () => {
    const t = convexTest(schema, modules);
    registerAgent(t, "agent");
    registerAllAggregates(t);

    const admin = t.withIdentity(asOrgUser("admin_install", "org_inst_1", "org:admin"));
    const member = t.withIdentity(asOrgUser("member_install", "org_inst_1", "org:member"));

    const workspaceId = await admin.mutation(api.workspaces.provisionWorkspace, {
      name: "Install Test Co",
    });

    const initial = await admin.query(api.widgetConfig.getWidgetInstallStatus, {});
    expect(initial.lastPingAt).toBeNull();
    expect(initial.lastPingOrigin).toBeNull();

    await expect(
      member.query(api.widgetConfig.getWidgetInstallStatus, {}),
    ).rejects.toThrow();

    // Non-http(s) origin should be ignored while ping timestamp still records
    await t.mutation(api.widget.recordWidgetPing, {
      workspaceId,
      origin: "javascript:alert(1)",
    });

    const afterUnsafe = await admin.query(api.widgetConfig.getWidgetInstallStatus, {});
    expect(afterUnsafe.lastPingAt).toEqual(expect.any(Number));
    expect(afterUnsafe.lastPingOrigin).toBeNull();

    await t.mutation(api.widget.recordWidgetPing, {
      workspaceId,
      origin: "https://docs.example.com/guide",
    });

    const afterValid = await admin.query(api.widgetConfig.getWidgetInstallStatus, {});
    expect(afterValid.lastPingOrigin).toBe("https://docs.example.com");
  });
});
