import { register as registerAggregate } from "@convex-dev/aggregate/test";
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../_generated/api";
import { parseLeadAnalysis } from "../lib/leadAnalysis";
import schema from "../schema";

const modules = (
  import.meta as unknown as {
    glob: (pattern: string) => Record<string, () => Promise<unknown>>;
  }
).glob("../**/*.ts");

const analysis = {
  fit: "strong",
  summary: "A dental clinic that books by phone.",
  angle: "Offer online booking.",
  nextStep: "Email the owner.",
} as const;

function identity(userId: string, orgId: string) {
  return {
    tokenIdentifier: `https://clerk.example.com|${userId}`,
    subject: userId,
    name: userId,
    email: `${userId}@example.com`,
    org_id: orgId,
    org_role: "org:admin",
  };
}

async function setup() {
  const t = convexTest(schema, modules);
  registerRateLimiter(t, "rateLimiter");
  registerAggregate(t, "leadsByStatus");
  const admin = t.withIdentity(identity("user_admin", "org_analysis"));
  const other = t.withIdentity(identity("user_other", "org_other"));
  await admin.mutation(api.workspaces.provisionWorkspace, { name: "Mine" });
  await other.mutation(api.workspaces.provisionWorkspace, { name: "Other" });
  const leadId = await admin.mutation(api.leads.createOrUpdateLead, {
    name: "Bright Smile",
    email: "hello@brightsmile.example",
    phone: "+353 1 555 0100",
    notes: "Private note",
    author: "Pat Example",
    category: "Dental clinic",
    reason: "No online booking",
  });
  await admin.mutation(api.leads.setOutreachStep, {
    leadId,
    step: "emailSent",
    done: true,
  });
  return { t, admin, other, leadId };
}

describe("reading an analysis", () => {
  it("reads JSON on its own or inside other text", () => {
    const json = JSON.stringify(analysis);
    expect(parseLeadAnalysis(json)).toEqual(analysis);
    expect(parseLeadAnalysis(`Sure!\n\`\`\`json\n${json}\n\`\`\``)).toEqual(analysis);
  });

  it("refuses anything incomplete", () => {
    expect(parseLeadAnalysis("I can't help with that")).toBeNull();
    expect(parseLeadAnalysis("{ broken }")).toBeNull();
    expect(parseLeadAnalysis("null")).toBeNull();
    expect(parseLeadAnalysis(JSON.stringify({ ...analysis, fit: "great" }))).toBeNull();
    expect(parseLeadAnalysis(JSON.stringify({ ...analysis, angle: " " }))).toBeNull();
  });
});

describe("lead analysis", () => {
  it("describes the business and progress, without contact details or notes", async () => {
    const { admin, leadId } = await setup();
    const prompt = await admin.query(api.leadAnalysis.getPrompt, { leadId });
    expect(prompt).toContain("Bright Smile");
    expect(prompt).toContain("No online booking");
    expect(prompt).toContain("Email sent");
    for (const secret of ["hello@", "555 0100", "Private note", "Pat Example"]) {
      expect(prompt).not.toContain(secret);
    }
  });

  it("saves an answer from the local Claude", async () => {
    const { admin, leadId } = await setup();
    await admin.mutation(api.leadAnalysis.saveLocalAnswer, {
      leadId,
      answer: JSON.stringify(analysis),
    });
    const { page } = await admin.query(api.leads.listLeads, {
      paginationOpts: { numItems: 5, cursor: null },
    });
    expect(page[0].analysis).toMatchObject({ ...analysis, model: "Your Claude" });
    await expect(
      admin.mutation(api.leadAnalysis.saveLocalAnswer, { leadId, answer: "No" }),
    ).rejects.toThrow(/couldn't be read/);
  });

  it("is closed to other workspaces and signed-out callers", async () => {
    const { t, other, leadId } = await setup();
    const answer = JSON.stringify(analysis);
    await expect(
      other.query(api.leadAnalysis.getPrompt, { leadId }),
    ).rejects.toThrow(/Lead not found/);
    await expect(
      other.mutation(api.leadAnalysis.saveLocalAnswer, { leadId, answer }),
    ).rejects.toThrow(/Lead not found/);
    await expect(
      other.action(api.leadAnalysis.analyzeLead, { leadId }),
    ).rejects.toThrow(/Lead not found/);
    await expect(
      t.query(api.leadAnalysis.getPrompt, { leadId }),
    ).rejects.toThrow();
  });
});
