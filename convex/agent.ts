import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { Agent } from "@convex-dev/agent";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { withFallback } from "./lib/aiModels";
import { rag, workspaceNamespace, type RagSourceType } from "./rag";
import { isFreeOpenRouterModel } from "./workspaces";

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY ?? "",
});

export interface SupportCitation {
  title: string;
  sourceType: RagSourceType | "unknown";
  sourceId: string;
  url?: string;
  slug?: string;
}

const FREE_MODEL_ROUTER = "openrouter/free";
/** Used when even the router has no model to offer. */
const LAST_RESORT_MODEL = "nvidia/nemotron-3.5-lightning:free";

/**
 * Hard guarantee that only free OpenRouter models are ever called, regardless
 * of what is stored on the workspace. Paid ids are never used, not even as a
 * fallback: anything that isn't `openrouter/free` or `*:free` becomes the
 * free router.
 */
export function resolveFreeModel(modelId: string | undefined): string {
  const trimmed = modelId?.trim();
  return trimmed && isFreeOpenRouterModel(trimmed) ? trimmed : FREE_MODEL_ROUTER;
}

/** The chosen free model, backed up by other free ones when it fails. */
export function freeLanguageModel(modelId: string | undefined) {
  const chosen = resolveFreeModel(modelId);
  const router = withFallback(
    openrouter.chat(FREE_MODEL_ROUTER),
    openrouter.chat(LAST_RESORT_MODEL),
  );
  return chosen === FREE_MODEL_ROUTER
    ? router
    : withFallback(openrouter.chat(chosen), router);
}

export function createSupportAgent(modelId: string, instructions?: string) {
  return new Agent(components.agent, {
    name: "Resolvd Support",
    languageModel: freeLanguageModel(modelId),
    instructions:
      instructions ??
      "You are Resolvd Support, a helpful, concise, and accurate customer support assistant.",
  });
}

export function buildSystemInstructions(params: {
  workspaceName: string;
  customPrompt?: string;
  contextBlocks: string[];
}): string {
  const basePrompt =
    params.customPrompt?.trim() ||
    `You are the AI customer support assistant for ${params.workspaceName}. Be warm, clear, concise, and helpful.`;

  const groundingRules = [
    "Answer the customer's question using the Knowledge Base Context below when relevant.",
    "If the context does not contain enough information to answer confidently, say so honestly and offer to connect them with a human support teammate.",
    "Never invent pricing, policies, guarantees, or URLs that are not present in the context.",
    "Use clean Markdown formatting (short paragraphs, bullet points, or code spans) when helpful.",
  ].join("\n- ");

  if (params.contextBlocks.length === 0) {
    // Free models guess freely unless this is spelled out.
    return `${basePrompt}

You have no information about ${params.workspaceName} beyond what is written above, because no knowledge base articles were found for this question. You must follow these rules:
- Do not give any other product facts, steps, code, links or prices, even if you think you know them or an earlier reply in this conversation gave them.
- When the question needs more than that, say in one or two sentences that you don't have that information and offer to connect them with a human teammate.
- You may still greet the customer, thank them, or ask what they need.`;
  }

  return `${basePrompt}\n\nGuidelines:\n- ${groundingRules}\n\nKnowledge Base Context:\n${params.contextBlocks.join("\n\n---\n\n")}`;
}

export const generateSupportReply = internalAction({
  args: {
    workspaceId: v.id("workspaces"),
    conversationId: v.id("conversations"),
    threadId: v.string(),
    promptMessageId: v.string(),
    prompt: v.string(),
  },
  handler: async (ctx, args) => {
    const context = await ctx.runQuery(
      internal.widget.getAgentWorkspaceContext,
      {
        workspaceId: args.workspaceId,
        conversationId: args.conversationId,
      },
    );

    if (!context || context.mode !== "ai") {
      return null;
    }

    // Without a working search the visitor still gets a reply: the prompt then
    // tells the model not to guess and to offer a person instead.
    const searchResult = await rag
      .search(ctx, {
        namespace: workspaceNamespace(args.workspaceId),
        query: args.prompt,
        limit: 5,
      })
      .catch((error: unknown) => {
        console.error("Knowledge base search failed:", error);
        return { entries: [], results: [] };
      });

    const entriesById = new Map(
      searchResult.entries.map((entry) => [entry.entryId, entry]),
    );

    const seenCitationKeys = new Set<string>();
    const rawCitations: SupportCitation[] = [];
    const contextBlocks: string[] = [];

    searchResult.results.forEach((result, index) => {
      const entry = entriesById.get(result.entryId);
      const metadata = entry?.metadata;
      const title = metadata?.title ?? entry?.title ?? "Knowledge Base Source";
      const sourceType: SupportCitation["sourceType"] =
        metadata?.sourceType ?? "unknown";
      const sourceId = metadata?.sourceId ?? result.entryId;
      const url = metadata?.url;

      const text = result.content.map((c) => c.text).join("\n").trim();
      if (text) {
        contextBlocks.push(
          `[${index + 1}] ${title} (${sourceType}${url ? ` — ${url}` : ""})\n${text}`,
        );
      }

      const dedupeKey = `${sourceType}:${sourceId}`;
      if (!seenCitationKeys.has(dedupeKey)) {
        seenCitationKeys.add(dedupeKey);
        rawCitations.push({
          title,
          sourceType,
          sourceId,
          url,
        });
      }
    });

    const citations = await ctx.runQuery(
      internal.widget.enrichCitationsWithSlugs,
      {
        workspaceId: args.workspaceId,
        citations: rawCitations,
      },
    );

    const system = buildSystemInstructions({
      workspaceName: context.workspaceName,
      customPrompt: context.systemPrompt,
      contextBlocks,
    });

    const agent = createSupportAgent(context.aiModel, system);

    const streamResult = await agent.streamText(
      ctx,
      { threadId: args.threadId },
      {
        promptMessageId: args.promptMessageId,
        system,
        // Keep support replies short and avoid reserving the model's full
        // output window.
        maxOutputTokens: 1024,
      },
      {
        saveStreamDeltas: {
          chunking: "word",
          throttleMs: 100,
        },
      },
    );

    await streamResult.consumeStream();
    const fullText = await streamResult.text;

    await ctx.runMutation(internal.widget.recordAssistantReply, {
      workspaceId: args.workspaceId,
      conversationId: args.conversationId,
      threadId: args.threadId,
      messageId: streamResult.messageId ?? `reply_${Date.now()}`,
      preview: fullText.trim().slice(0, 140) || "AI Assistant replied",
      citations,
    });

    return null;
  },
});
