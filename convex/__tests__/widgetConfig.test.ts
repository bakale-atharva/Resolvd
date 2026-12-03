import { register as registerAgent } from "@convex-dev/agent/test";
import { register as registerAggregate } from "@convex-dev/aggregate/test";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../_generated/api";
import schema from "../schema";

const modules = (
  import.meta as unknown as {
    glob: (pattern: string) => Record<string, () => Promise<unknown>>;
  }
).glob("../**/*.ts");

function createTestHarness() {
  const t = convexTest(schema, modules);
  registerAgent(t, "agent");
  registerAggregate(t, "conversationsByUnread");
  registerAggregate(t, "conversationsByAssignee");
  registerAggregate(t, "leadsByStatus");
  return t;
}

function asOrgUser(
  userId: string,
  orgId: string,
  role: "org:admin" | "org:member" = "org:admin",
) {
  return {
    tokenIdentifier: `https://clerk.example.com|${userId}`,
    subject: userId,
    name: userId,
    email: `${userId}@example.com`,
    org_id: orgId,
    org_role: role,
  };
}

describe("Widget Customizer (Phase 5B)", () => {
  it("lets admins read and save settings that the public widget reflects", async () => {
    const t = createTestHarness();
    const admin = t.withIdentity(asOrgUser("user_admin", "org_cfg_1"));
    const workspaceId = await admin.mutation(api.workspaces.provisionWorkspace, {
      name: "Acme",
    });

    const initial = await admin.query(api.widgetConfig.getWidgetConfig, {});
    expect(initial.settings.title).toBe("Acme Support");
    expect(initial.canHideBranding).toBe(false);
    expect(initial.logoUrl).toBeNull();

    await admin.mutation(api.widgetConfig.updateWidgetConfig, {
      settings: {
        ...initial.settings,
        primaryColor: "#1D4ED8",
        position: "bottom-left",
        borderRadius: 8,
        title: "  Acme Help  ",
        proactiveEnabled: true,
        proactiveDelaySeconds: 5,
        leadGateEnabled: true,
        leadGateFields: { name: false, email: true, phone: false },
        faqs: [
          { question: "How do I reset my password?", answer: "  " },
          { question: "   " },
        ],
      },
    });

    const saved = await admin.query(api.widgetConfig.getWidgetConfig, {});
    expect(saved.settings).toMatchObject({
      primaryColor: "#1d4ed8",
      position: "bottom-left",
      borderRadius: 8,
      title: "Acme Help",
      proactiveEnabled: true,
      leadGateEnabled: true,
      faqs: [{ question: "How do I reset my password?" }],
    });

    const publicConfig = await t.query(api.widget.getPublicWidgetConfig, {
      workspaceId,
    });
    expect(publicConfig).toMatchObject({
      primaryColor: "#1d4ed8",
      position: "bottom-left",
      title: "Acme Help",
      leadGateFields: { name: false, email: true, phone: false },
    });
  });

  it("validates settings and gates branding removal on plan", async () => {
    const t = createTestHarness();
    const admin = t.withIdentity(asOrgUser("user_admin", "org_cfg_2"));
    await admin.mutation(api.workspaces.provisionWorkspace, { name: "Beta" });
    const { settings } = await admin.query(api.widgetConfig.getWidgetConfig, {});

    const save = (patch: Partial<typeof settings>) =>
      admin.mutation(api.widgetConfig.updateWidgetConfig, {
        settings: { ...settings, ...patch },
      });

    await expect(save({ primaryColor: "red" })).rejects.toThrow(/hex color/);
    await expect(save({ borderRadius: 99 })).rejects.toThrow(/Corner radius/);
    await expect(save({ title: "   " })).rejects.toThrow(/Title is required/);
    await expect(
      save({
        leadGateEnabled: true,
        leadGateFields: { name: false, email: false, phone: false },
      }),
    ).rejects.toThrow(/at least one field/);
    await expect(
      save({ faqs: Array.from({ length: 9 }, (_, i) => ({ question: `Q${i}` })) }),
    ).rejects.toThrow(/up to 8/);
    await expect(save({ hideBranding: true })).rejects.toThrow(/Pro or Scale/);
  });

  it("restricts the customizer to admins of the active workspace", async () => {
    const t = createTestHarness();
    const admin = t.withIdentity(asOrgUser("user_admin", "org_cfg_3"));
    const member = t.withIdentity(
      asOrgUser("user_member", "org_cfg_3", "org:member"),
    );
    const otherAdmin = t.withIdentity(asOrgUser("user_other", "org_cfg_4"));

    const workspaceId = await admin.mutation(api.workspaces.provisionWorkspace, {
      name: "Gamma",
    });
    await otherAdmin.mutation(api.workspaces.provisionWorkspace, {
      name: "Delta",
    });
    const { settings } = await admin.query(api.widgetConfig.getWidgetConfig, {});

    await expect(
      member.query(api.widgetConfig.getWidgetConfig, {}),
    ).rejects.toThrow(/admin role required/);
    await expect(
      member.mutation(api.widgetConfig.updateWidgetConfig, { settings }),
    ).rejects.toThrow(/admin role required/);
    await expect(
      member.mutation(api.widgetConfig.generateLogoUploadUrl, {}),
    ).rejects.toThrow(/admin role required/);

    // Another org's admin only ever edits their own workspace
    await otherAdmin.mutation(api.widgetConfig.updateWidgetConfig, {
      settings: { ...settings, title: "Hijacked" },
    });
    const gamma = await t.query(api.widget.getPublicWidgetConfig, { workspaceId });
    expect(gamma?.title).toBe("Gamma Support");
  });

  it("replaces and removes the logo, deleting the old file", async () => {
    const t = createTestHarness();
    const admin = t.withIdentity(asOrgUser("user_admin", "org_cfg_5"));
    await admin.mutation(api.workspaces.provisionWorkspace, { name: "Logo Co" });
    const { settings } = await admin.query(api.widgetConfig.getWidgetConfig, {});

    const png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });
    const firstLogo = await t.run((ctx) => ctx.storage.store(png));
    const secondLogo = await t.run((ctx) => ctx.storage.store(png));
    const textFile = await t.run((ctx) =>
      ctx.storage.store(new Blob(["hello"], { type: "text/plain" })),
    );

    await expect(
      admin.mutation(api.widgetConfig.updateWidgetConfig, {
        settings,
        logoStorageId: textFile,
      }),
    ).rejects.toThrow(/must be an image/);

    await admin.mutation(api.widgetConfig.updateWidgetConfig, {
      settings,
      logoStorageId: firstLogo,
    });
    expect(
      (await admin.query(api.widgetConfig.getWidgetConfig, {})).logoStorageId,
    ).toEqual(firstLogo);

    // Omitting logoStorageId keeps the logo
    await admin.mutation(api.widgetConfig.updateWidgetConfig, { settings });
    expect(
      (await admin.query(api.widgetConfig.getWidgetConfig, {})).logoStorageId,
    ).toEqual(firstLogo);

    await admin.mutation(api.widgetConfig.updateWidgetConfig, {
      settings,
      logoStorageId: secondLogo,
    });
    expect(await t.run((ctx) => ctx.storage.getUrl(firstLogo))).toBeNull();

    await admin.mutation(api.widgetConfig.updateWidgetConfig, {
      settings,
      logoStorageId: null,
    });
    const cleared = await admin.query(api.widgetConfig.getWidgetConfig, {});
    expect(cleared.logoStorageId).toBeNull();
    expect(await t.run((ctx) => ctx.storage.getUrl(secondLogo))).toBeNull();
  });
});
