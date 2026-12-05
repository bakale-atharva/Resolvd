import { register as registerAgent } from "@convex-dev/agent/test";
import { register as registerAggregate } from "@convex-dev/aggregate/test";
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../_generated/api";
import { csvCell } from "../lib/leads";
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

const firstPage = { numItems: 25, cursor: null };

describe("Lead Management Pipeline (Phase 5A)", () => {
  it("dedupes widget + manual leads, filters, searches, and tracks status counts", async () => {
    const t = createTestHarness();
    const admin = t.withIdentity(asOrgUser("user_admin", "org_leads_1"));
    const member = t.withIdentity(
      asOrgUser("user_member", "org_leads_1", "org:member"),
    );

    const workspaceId = await admin.mutation(api.workspaces.provisionWorkspace, {
      name: "Leads Corp",
    });

    // Widget session with lead info creates a widget_gate lead
    const session = await t.mutation(api.widget.startOrResumeVisitorSession, {
      workspaceId,
      visitorSessionId: "visitor_1",
      visitorName: "Clara Visitor",
      visitorEmail: "Clara@Example.com",
    });

    // Lead capture on the same conversation updates, not duplicates
    const capturedId = await t.mutation(api.widget.submitLeadCapture, {
      workspaceId,
      conversationId: session.conversationId,
      visitorSessionId: "visitor_1",
      phone: "+1 555 0100",
    });

    // Manual lead with the same email (different case) merges into it
    const manualSameId = await member.mutation(api.leads.createOrUpdateLead, {
      email: "clara@example.com",
      notes: "Asked about enterprise plan",
    });
    expect(manualSameId).toEqual(capturedId);

    // A distinct manual lead
    const davidId = await member.mutation(api.leads.createOrUpdateLead, {
      name: "David Buyer",
      email: "david@buyer.io",
    });

    const all = await member.query(api.leads.listLeads, {
      paginationOpts: firstPage,
    });
    expect(all.page).toHaveLength(2);
    // Newest first by default
    expect(all.page[0]._id).toEqual(davidId);
    const clara = all.page[1];
    expect(clara).toMatchObject({
      name: "Clara Visitor",
      email: "clara@example.com",
      phone: "+1 555 0100",
      source: "widget_gate",
      status: "new",
      notes: "Asked about enterprise plan",
      conversationId: session.conversationId,
    });

    const asc = await member.query(api.leads.listLeads, {
      order: "asc",
      paginationOpts: firstPage,
    });
    expect(asc.page[0]._id).toEqual(capturedId);

    // Source filter
    const manualOnly = await member.query(api.leads.listLeads, {
      source: "manual",
      paginationOpts: firstPage,
    });
    expect(manualOnly.page.map((l) => l._id)).toEqual([davidId]);

    // Full-text search on name/email/phone
    const searched = await member.query(api.leads.listLeads, {
      search: "david",
      paginationOpts: firstPage,
    });
    expect(searched.page.map((l) => l._id)).toEqual([davidId]);

    expect(await member.query(api.leads.getLeadCounts, {})).toEqual({
      total: 2,
      new: 2,
      contacted: 0,
      closed: 0,
    });

    // Status pipeline
    await member.mutation(api.leads.updateLeadStatus, {
      leadId: davidId,
      status: "contacted",
    });
    await member.mutation(api.leads.updateLeadStatus, {
      leadId: capturedId,
      status: "closed",
    });
    expect(await member.query(api.leads.getLeadCounts, {})).toEqual({
      total: 2,
      new: 0,
      contacted: 1,
      closed: 1,
    });
    const inbox = await member.query(api.inbox.getInboxCounts, {});
    expect(inbox.newLeads).toBe(0);

    const contacted = await member.query(api.leads.listLeads, {
      status: "contacted",
      paginationOpts: firstPage,
    });
    expect(contacted.page.map((l) => l._id)).toEqual([davidId]);

    // CSV export respects filters
    const exported = await member.query(api.leads.exportLeadsCsv, {});
    expect(exported.rowCount).toBe(2);
    expect(exported.truncated).toBe(false);
    const lines = exported.csv.split("\r\n");
    expect(lines[0]).toBe(
      "Name,Email,Phone,Status,Source,Notes,Created At,Updated At,Lead ID,Conversation ID",
    );
    expect(lines[1]).toContain("David Buyer,david@buyer.io");
    // Leading "+" is neutralised against formula injection
    expect(lines[2]).toContain("'+1 555 0100");

    const closedCsv = await member.query(api.leads.exportLeadsCsv, {
      status: "closed",
    });
    expect(closedCsv.rowCount).toBe(1);
  });

  it("validates input and enforces tenant isolation", async () => {
    const t = createTestHarness();
    const orgA = t.withIdentity(asOrgUser("user_a", "org_a"));
    const orgB = t.withIdentity(asOrgUser("user_b", "org_b"));

    await orgA.mutation(api.workspaces.provisionWorkspace, { name: "A Corp" });
    await orgB.mutation(api.workspaces.provisionWorkspace, { name: "B Corp" });

    await expect(
      orgA.mutation(api.leads.createOrUpdateLead, {}),
    ).rejects.toThrow(/at least one contact field/);
    await expect(
      orgA.mutation(api.leads.createOrUpdateLead, { email: "not-an-email" }),
    ).rejects.toThrow(/valid email/);

    const leadA = await orgA.mutation(api.leads.createOrUpdateLead, {
      name: "Secret Lead",
      email: "secret@a.com",
    });

    // Org B cannot see, search, export, or modify Org A's lead
    const bList = await orgB.query(api.leads.listLeads, {
      paginationOpts: firstPage,
    });
    expect(bList.page).toHaveLength(0);
    const bSearch = await orgB.query(api.leads.listLeads, {
      search: "secret",
      paginationOpts: firstPage,
    });
    expect(bSearch.page).toHaveLength(0);
    const bExport = await orgB.query(api.leads.exportLeadsCsv, {});
    expect(bExport.rowCount).toBe(0);
    await expect(
      orgB.mutation(api.leads.updateLeadStatus, {
        leadId: leadA,
        status: "closed",
      }),
    ).rejects.toThrow(/Lead not found/);

    // Same email in another workspace creates a separate lead
    const leadB = await orgB.mutation(api.leads.createOrUpdateLead, {
      email: "secret@a.com",
    });
    expect(leadB).not.toEqual(leadA);

    // Unauthenticated callers are rejected
    await expect(
      t.query(api.leads.listLeads, { paginationOpts: firstPage }),
    ).rejects.toThrow(/Unauthenticated/);
  });

  it("escapes CSV cells", () => {
    expect(csvCell('He said "hi", then left')).toBe('"He said ""hi"", then left"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(42)).toBe("42");
  });
});
