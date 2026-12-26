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
      "Name,Email,Phone,Status,Source,Notes,Created At,Updated At,Lead ID,Conversation ID,Service,Fit Score,Category,Website,Address,Reason,First Line,Contact Route,Found On,Post URL,Author,Email Sent,DM Sent,First Follow-up,Second Follow-up,Replied,Call Booked,Next Follow-up,Outcome",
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

  describe("prospecting details", () => {
    // Made-up lead: this repo is public, so never paste real ones here.
    const details = {
      service: "AI agents and chatbots",
      fitScore: 87,
      category: "Dental clinic",
      website: "https://brightsmile.example",
      address: "12 Harbour Road, Dublin",
      reason: "No online booking",
      firstLine: "Saw your clinic only books by phone.",
      contactRoute: "email",
      foundOn: "maps" as const,
      postUrl: "https://maps.example/brightsmile",
      author: "Pat Example",
    };

    async function setup() {
      const t = createTestHarness();
      const admin = t.withIdentity(asOrgUser("user_admin", "org_details"));
      const workspaceId = await admin.mutation(
        api.workspaces.provisionWorkspace,
        { name: "Details Corp" },
      );
      return { t, admin, workspaceId };
    }

    it("stores every detail field", async () => {
      const { admin } = await setup();
      await admin.mutation(api.leads.createOrUpdateLead, {
        name: "Bright Smile",
        email: "hello@brightsmile.example",
        ...details,
      });
      const { page } = await admin.query(api.leads.listLeads, {
        paginationOpts: firstPage,
      });
      expect(page).toHaveLength(1);
      expect(page[0]).toMatchObject(details);
    });

    it("updates given details and keeps the rest", async () => {
      const { admin } = await setup();
      const email = "hello@brightsmile.example";
      await admin.mutation(api.leads.createOrUpdateLead, { email, ...details });
      await admin.mutation(api.leads.createOrUpdateLead, {
        email,
        fitScore: 0,
        category: "Orthodontist",
        address: "  ",
      });
      const { page } = await admin.query(api.leads.listLeads, {
        paginationOpts: firstPage,
      });
      expect(page).toHaveLength(1);
      expect(page[0]).toMatchObject({
        ...details,
        fitScore: 0,
        category: "Orthodontist",
      });
    });

    it.each(["chatbots", "dental", "brightsmile", "harbour"])(
      "finds a lead by service, category, website or address: %s",
      async (search) => {
        const { admin } = await setup();
        const id = await admin.mutation(api.leads.createOrUpdateLead, {
          name: "Clinic",
          ...details,
        });
        await admin.mutation(api.leads.createOrUpdateLead, { name: "Other" });
        const { page } = await admin.query(api.leads.listLeads, {
          search,
          paginationOpts: firstPage,
        });
        expect(page.map((l) => l._id)).toEqual([id]);
      },
    );

    it("stays searchable by its details after the visitor uses the widget", async () => {
      const { t, admin, workspaceId } = await setup();
      const id = await admin.mutation(api.leads.createOrUpdateLead, {
        email: "hello@brightsmile.example",
        ...details,
      });
      await t.mutation(api.widget.startOrResumeVisitorSession, {
        workspaceId,
        visitorSessionId: "visitor_details",
        visitorName: "Pat",
        visitorEmail: "hello@brightsmile.example",
      });
      const { page } = await admin.query(api.leads.listLeads, {
        search: "harbour",
        paginationOpts: firstPage,
      });
      expect(page.map((l) => l._id)).toEqual([id]);
    });

    it("filters the list, search and export by service", async () => {
      const { admin } = await setup();
      const add = (name: string, service?: string) =>
        admin.mutation(api.leads.createOrUpdateLead, { name, service });
      const agentA = await add("Clinic A", "AI agents");
      const agentB = await add("Clinic B", "AI agents");
      await add("Clinic C", "Flutter apps");
      await add("Clinic D");
      await admin.mutation(api.leads.updateLeadStatus, {
        leadId: agentB,
        status: "contacted",
      });

      const ids = async (filters: {
        search?: string;
        status?: "new" | "contacted";
        source?: "manual" | "import";
      }) =>
        (
          await admin.query(api.leads.listLeads, {
            service: "AI agents",
            ...filters,
            paginationOpts: firstPage,
          })
        ).page.map((l) => l._id);

      expect(await ids({})).toEqual([agentB, agentA]);
      expect(await ids({ status: "new" })).toEqual([agentA]);
      expect(await ids({ source: "import" })).toEqual([]);
      expect((await ids({ search: "clinic" })).sort()).toEqual(
        [agentA, agentB].sort(),
      );
      const exported = await admin.query(api.leads.exportLeadsCsv, {
        service: "AI agents",
      });
      expect(exported.rowCount).toBe(2);
    });

    it("exports the details after the original columns", async () => {
      const { admin } = await setup();
      await admin.mutation(api.leads.createOrUpdateLead, {
        name: "Bright Smile",
        ...details,
      });
      const { csv } = await admin.query(api.leads.exportLeadsCsv, {});
      expect(csv.split("\r\n")[1]).toMatch(
        /,AI agents and chatbots,87,Dental clinic,https:\/\/brightsmile\.example,"12 Harbour Road, Dublin",No online booking,Saw your clinic only books by phone\.,email,maps,https:\/\/maps\.example\/brightsmile,Pat Example,{8}$/,
      );
    });

    it("rejects details that are too long", async () => {
      const { admin } = await setup();
      await expect(
        admin.mutation(api.leads.createOrUpdateLead, {
          name: "Clinic",
          reason: "x".repeat(5001),
        }),
      ).rejects.toThrow(/reason is too long/i);
    });

    it("rejects a fit score that is not a real number", async () => {
      const { admin } = await setup();
      await expect(
        admin.mutation(api.leads.createOrUpdateLead, {
          name: "Clinic",
          fitScore: Number.NaN,
        }),
      ).rejects.toThrow(/fit score/i);
    });
  });

  describe("CSV import", () => {
    async function setup() {
      const t = createTestHarness();
      const admin = t.withIdentity(asOrgUser("user_admin", "org_import"));
      const workspaceId = await admin.mutation(
        api.workspaces.provisionWorkspace,
        { name: "Import Corp" },
      );
      const list = async () =>
        (
          await admin.query(api.leads.listLeads, { paginationOpts: firstPage })
        ).page;
      return { t, admin, workspaceId, list };
    }

    const rows = [
      { name: "Clinic", email: "Hi@Clinic.example", service: "AI agents", fitScore: 8 },
      { name: "Bakery", email: "hi@bakery.example", service: "Flutter apps" },
    ];

    it("creates new leads and updates the counts", async () => {
      const { admin, list } = await setup();
      expect(await admin.mutation(api.leads.importLeads, { rows })).toEqual({
        created: 2,
        updated: 0,
        skipped: [],
      });
      expect(await list()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            email: "hi@clinic.example",
            source: "import",
            status: "new",
            fitScore: 8,
          }),
        ]),
      );
      expect(await admin.query(api.leads.getLeadCounts, {})).toMatchObject({
        total: 2,
        new: 2,
      });
    });

    it("adds nothing when the same rows are imported twice", async () => {
      const { admin } = await setup();
      await admin.mutation(api.leads.importLeads, { rows });
      expect(await admin.mutation(api.leads.importLeads, { rows })).toEqual({
        created: 0,
        updated: 2,
        skipped: [],
      });
      expect(await admin.query(api.leads.getLeadCounts, {})).toMatchObject({
        total: 2,
      });
    });

    it("keeps status, notes, source and created date on an existing lead", async () => {
      const { admin, list } = await setup();
      const leadId = await admin.mutation(api.leads.createOrUpdateLead, {
        email: "hi@clinic.example",
        notes: "Call after lunch",
      });
      await admin.mutation(api.leads.updateLeadStatus, {
        leadId,
        status: "contacted",
      });
      const [before] = await list();
      await admin.mutation(api.leads.importLeads, { rows: [rows[0]] });
      const [after] = await list();
      expect(after).toMatchObject({
        _id: leadId,
        name: "Clinic",
        service: "AI agents",
        status: "contacted",
        notes: "Call after lunch",
        source: "manual",
        createdAt: before.createdAt,
      });
    });

    it("skips bad rows, says why, and imports the rest", async () => {
      const { admin, list } = await setup();
      const result = await admin.mutation(api.leads.importLeads, {
        rows: [
          { name: "No email" },
          { email: "nope" },
          { email: "a@b.example", reason: "x".repeat(5001) },
          rows[0],
        ],
      });
      expect(result).toEqual({
        created: 1,
        updated: 0,
        skipped: [
          { index: 0, reason: "No email address" },
          { index: 1, reason: "Email address is not valid" },
          { index: 2, reason: "Reason is too long" },
        ],
      });
      expect(await list()).toHaveLength(1);
    });

    it("takes at most 100 rows per call", async () => {
      const { admin } = await setup();
      const many = Array.from({ length: 101 }, (_, i) => ({
        email: `lead${i}@a.example`,
      }));
      await expect(
        admin.mutation(api.leads.importLeads, { rows: many }),
      ).rejects.toThrow(/100/);
    });

    it("only touches the caller's workspace and needs a sign-in", async () => {
      const { t, admin, list } = await setup();
      const other = t.withIdentity(asOrgUser("user_other", "org_other"));
      await other.mutation(api.workspaces.provisionWorkspace, { name: "Other" });
      await admin.mutation(api.leads.importLeads, { rows });
      expect(
        await other.mutation(api.leads.importLeads, { rows: [rows[0]] }),
      ).toMatchObject({ created: 1 });
      expect(await list()).toHaveLength(2);
      await expect(
        t.mutation(api.leads.importLeads, { rows }),
      ).rejects.toThrow(/Unauthenticated/);
    });

    it("lists each service once, for this workspace only", async () => {
      const { t, admin } = await setup();
      const other = t.withIdentity(asOrgUser("user_other", "org_other"));
      await other.mutation(api.workspaces.provisionWorkspace, { name: "Other" });
      await admin.mutation(api.leads.importLeads, {
        rows: [...rows, { email: "c@c.example", service: "AI agents" }],
      });
      await admin.mutation(api.leads.createOrUpdateLead, { name: "No service" });
      expect(await admin.query(api.leads.listLeadServices, {})).toEqual([
        "AI agents",
        "Flutter apps",
      ]);
      expect(await other.query(api.leads.listLeadServices, {})).toEqual([]);
    });
  });

  describe("lead notes", () => {
    it("saves and clears notes, only within the workspace", async () => {
      const t = createTestHarness();
      const admin = t.withIdentity(asOrgUser("user_admin", "org_notes"));
      const other = t.withIdentity(asOrgUser("user_other", "org_other"));
      await admin.mutation(api.workspaces.provisionWorkspace, { name: "Notes" });
      await other.mutation(api.workspaces.provisionWorkspace, { name: "Other" });
      const leadId = await admin.mutation(api.leads.createOrUpdateLead, {
        name: "Pat",
      });
      const notes = async () =>
        (
          await admin.query(api.leads.listLeads, { paginationOpts: firstPage })
        ).page[0].notes;

      await admin.mutation(api.leads.updateLeadNotes, { leadId, notes: " Hi " });
      expect(await notes()).toBe("Hi");
      await expect(
        other.mutation(api.leads.updateLeadNotes, { leadId, notes: "Mine" }),
      ).rejects.toThrow(/Lead not found/);
      await admin.mutation(api.leads.updateLeadNotes, { leadId, notes: "" });
      expect(await notes()).toBeUndefined();
    });
  });

  describe("outreach tracker", () => {
    async function setup() {
      const t = createTestHarness();
      const admin = t.withIdentity(asOrgUser("user_admin", "org_outreach"));
      const other = t.withIdentity(asOrgUser("user_other", "org_other"));
      await admin.mutation(api.workspaces.provisionWorkspace, { name: "Mine" });
      await other.mutation(api.workspaces.provisionWorkspace, { name: "Other" });
      const leadId = await admin.mutation(api.leads.createOrUpdateLead, {
        name: "Clinic",
        email: "hi@clinic.example",
      });
      const lead = async () =>
        (await admin.query(api.leads.listLeads, { paginationOpts: firstPage }))
          .page[0];
      return { t, admin, other, leadId, lead };
    }

    it("dates each step on its own and keeps the first date", async () => {
      const { admin, leadId, lead } = await setup();
      const mark = (step: "emailSent" | "dmSent") =>
        admin.mutation(api.leads.setOutreachStep, { leadId, step, done: true });

      const before = Date.now();
      await mark("emailSent");
      const emailSent = (await lead()).outreach?.emailSent;
      expect(emailSent).toBeGreaterThanOrEqual(before);

      await new Promise((resolve) => setTimeout(resolve, 5));
      await mark("dmSent");
      await mark("emailSent");
      const { outreach } = await lead();
      expect(outreach?.emailSent).toBe(emailSent);
      expect(outreach?.dmSent).toBeGreaterThan(emailSent!);
    });

    it("clears one step and leaves the others", async () => {
      const { admin, leadId, lead } = await setup();
      for (const step of ["emailSent", "firstFollowUp"] as const) {
        await admin.mutation(api.leads.setOutreachStep, { leadId, step, done: true });
      }
      await admin.mutation(api.leads.setOutreachStep, {
        leadId,
        step: "firstFollowUp",
        done: false,
      });
      expect(Object.keys((await lead()).outreach ?? {})).toEqual(["emailSent"]);
    });

    it("moves a new lead to contacted, counts included", async () => {
      const { admin, leadId, lead } = await setup();
      await admin.mutation(api.leads.setOutreachStep, {
        leadId,
        step: "dmSent",
        done: true,
      });
      expect((await lead()).status).toBe("contacted");
      expect(await admin.query(api.leads.getLeadCounts, {})).toMatchObject({
        new: 0,
        contacted: 1,
      });
    });

    it("does not reopen a closed lead", async () => {
      const { admin, leadId, lead } = await setup();
      await admin.mutation(api.leads.updateLeadStatus, { leadId, status: "closed" });
      await admin.mutation(api.leads.setOutreachStep, {
        leadId,
        step: "replied",
        done: true,
      });
      expect((await lead()).status).toBe("closed");
    });

    it("sets and clears the next follow-up and the outcome separately", async () => {
      const { admin, leadId, lead } = await setup();
      await admin.mutation(api.leads.updateLeadTracking, {
        leadId,
        nextFollowUp: "2027-01-04",
      });
      await admin.mutation(api.leads.updateLeadTracking, {
        leadId,
        outcome: "interested",
      });
      expect(await lead()).toMatchObject({
        nextFollowUp: "2027-01-04",
        outcome: "interested",
      });
      await admin.mutation(api.leads.updateLeadTracking, {
        leadId,
        nextFollowUp: null,
      });
      const cleared = await lead();
      expect(cleared.nextFollowUp).toBeUndefined();
      expect(cleared.outcome).toBe("interested");
    });

    it("rejects a follow-up date that does not exist", async () => {
      const { admin, leadId } = await setup();
      for (const nextFollowUp of ["tomorrow", "2027-02-30", "2027-13-01"]) {
        await expect(
          admin.mutation(api.leads.updateLeadTracking, { leadId, nextFollowUp }),
        ).rejects.toThrow(/valid date/);
      }
    });

    it("keeps the tracking when the lead is imported again", async () => {
      const { admin, leadId, lead } = await setup();
      await admin.mutation(api.leads.setOutreachStep, {
        leadId,
        step: "emailSent",
        done: true,
      });
      await admin.mutation(api.leads.updateLeadTracking, {
        leadId,
        nextFollowUp: "2027-01-04",
        outcome: "not_now",
      });
      const { outreach } = await lead();
      await admin.mutation(api.leads.importLeads, {
        rows: [{ email: "hi@clinic.example", service: "AI agents" }],
      });
      expect(await lead()).toMatchObject({
        outreach,
        nextFollowUp: "2027-01-04",
        outcome: "not_now",
        service: "AI agents",
      });
    });

    it("is closed to other workspaces and signed-out callers", async () => {
      const { t, other, leadId, lead } = await setup();
      const step = { leadId, step: "emailSent", done: true } as const;
      const tracking = { leadId, outcome: "won" } as const;
      await expect(
        other.mutation(api.leads.setOutreachStep, step),
      ).rejects.toThrow(/Lead not found/);
      await expect(
        other.mutation(api.leads.updateLeadTracking, tracking),
      ).rejects.toThrow(/Lead not found/);
      await expect(t.mutation(api.leads.setOutreachStep, step)).rejects.toThrow();
      await expect(
        t.mutation(api.leads.updateLeadTracking, tracking),
      ).rejects.toThrow();
      expect((await lead()).outreach).toBeUndefined();
      expect((await lead()).outcome).toBeUndefined();
    });

    it("exports the tracking after the other columns", async () => {
      const { admin, leadId, lead } = await setup();
      await admin.mutation(api.leads.setOutreachStep, {
        leadId,
        step: "dmSent",
        done: true,
      });
      await admin.mutation(api.leads.updateLeadTracking, {
        leadId,
        nextFollowUp: "2027-01-04",
        outcome: "interested",
      });
      const sent = new Date((await lead()).outreach!.dmSent!).toISOString();
      const { csv } = await admin.query(api.leads.exportLeadsCsv, {});
      expect(
        csv.split("\r\n")[1].endsWith(`,,${sent},,,,,2027-01-04,interested`),
      ).toBe(true);
    });
  });

  it("escapes CSV cells", () => {
    expect(csvCell('He said "hi", then left')).toBe('"He said ""hi"", then left"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(42)).toBe("42");
  });
});
