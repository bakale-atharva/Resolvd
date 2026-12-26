import { generateText } from "ai";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { action, internalMutation, mutation, query } from "./_generated/server";
import { freeLanguageModel } from "./agent";
import { requireWorkspaceMember } from "./lib/auth";
import { buildLeadPrompt, parseLeadAnalysis } from "./lib/leadAnalysis";
import { enforceRateLimit } from "./lib/rateLimits";

const TIMEOUT_MS = 90_000;
const UNREADABLE = "The answer couldn't be read. Try again.";

async function requireLead(ctx: QueryCtx, leadId: Id<"leads">) {
  const { workspace } = await requireWorkspaceMember(ctx);
  const lead = await ctx.db.get(leadId);
  if (!lead || lead.workspaceId !== workspace._id) {
    throw new ConvexError("Lead not found");
  }
  return { workspace, lead };
}

async function saveAnswer(
  ctx: MutationCtx,
  lead: Doc<"leads">,
  answer: string,
  model: string,
) {
  const analysis = parseLeadAnalysis(answer);
  if (!analysis) throw new ConvexError(UNREADABLE);
  const now = Date.now();
  await ctx.db.patch(lead._id, {
    analysis: { ...analysis, model, createdAt: now },
    updatedAt: now,
  });
}

/** Checks access and the rate limit, then returns what the action needs. */
export const start = internalMutation({
  args: { leadId: v.id("leads") },
  handler: async (ctx, { leadId }) => {
    const { workspace, lead } = await requireLead(ctx, leadId);
    await enforceRateLimit(ctx, "leadAnalysis", workspace._id);
    return { prompt: buildLeadPrompt(lead), aiModel: workspace.aiModel };
  },
});

export const save = internalMutation({
  args: { leadId: v.id("leads"), answer: v.string(), model: v.string() },
  handler: async (ctx, { leadId, answer, model }) => {
    const { lead } = await requireLead(ctx, leadId);
    await saveAnswer(ctx, lead, answer, model);
    return null;
  },
});

/** Analyzes a lead with the workspace's free AI model and saves the result. */
export const analyzeLead = action({
  args: { leadId: v.id("leads") },
  handler: async (ctx, { leadId }): Promise<null> => {
    const { prompt, aiModel }: { prompt: string; aiModel: string } =
      await ctx.runMutation(internal.leadAnalysis.start, { leadId });

    let answer: string;
    let model: string;
    try {
      const result = await generateText({
        model: freeLanguageModel(aiModel),
        prompt,
        // Some free models think at length before they answer.
        maxOutputTokens: 6000,
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      });
      answer = result.text;
      model = result.response.modelId;
    } catch (error) {
      console.error("Lead analysis failed:", error);
      throw new ConvexError(
        "The free AI models are busy right now. Try again in a minute.",
      );
    }
    await ctx.runMutation(internal.leadAnalysis.save, { leadId, answer, model });
    return null;
  },
});

/** The request for a lead, for a model that runs on the member's computer. */
export const getPrompt = query({
  args: { leadId: v.id("leads") },
  handler: async (ctx, { leadId }) => {
    const { lead } = await requireLead(ctx, leadId);
    return buildLeadPrompt(lead);
  },
});

/** Saves an answer from the member's own Claude, checked like any other. */
export const saveLocalAnswer = mutation({
  args: { leadId: v.id("leads"), answer: v.string() },
  handler: async (ctx, { leadId, answer }) => {
    const { lead } = await requireLead(ctx, leadId);
    await saveAnswer(ctx, lead, answer, "Your Claude");
    return null;
  },
});
