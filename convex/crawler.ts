import { Workpool } from "@convex-dev/workpool";
import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { internalMutation, mutation, query } from "./_generated/server";
import { syncKbSourceDelete, syncKbSourceInsert } from "./lib/aggregates";
import { requireWorkspaceAdmin, requireWorkspaceMember } from "./lib/auth";
import { incrementUsageMeter, resolveCrawlPageBudget } from "./lib/quota";
import { enforceRateLimit } from "./lib/rateLimits";
import { validateCrawlUrl } from "./lib/ssrf";

const crawlPool = new Workpool(components.workpool, {
  maxParallelism: 3,
  retryActionsByDefault: false,
});

const PURGE_BATCH_SIZE = 100;

function resolveMaxDepth(requested: number | undefined): number {
  return Math.min(Math.max(Math.floor(requested ?? 2), 0), 3);
}

async function enqueueCrawlPage(
  ctx: MutationCtx,
  params: {
    workspaceId: Id<"workspaces">;
    sourceId: Id<"kbSources">;
    pageId: Id<"crawlPages">;
    url: string;
    depth: number;
    maxDepth: number;
    maxPages: number;
    rootOrigin: string;
  },
) {
  await crawlPool.enqueueAction(ctx, internal.crawlerNode.crawlPage, params, {
    onComplete: internal.crawler.onCrawlPageComplete,
    context: { sourceId: params.sourceId, pageId: params.pageId },
  });
}

/** Pages belonging to an earlier run of a re-crawled source are stale. */
function isFromCurrentRun(page: Doc<"crawlPages">, source: Doc<"kbSources">) {
  return page.createdAt >= (source.crawlStartedAt ?? 0);
}

export const listWebsiteSources = query({
  args: {},
  handler: async (ctx) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    return await ctx.db
      .query("kbSources")
      .withIndex("by_workspaceId_and_type", (q) =>
        q.eq("workspaceId", workspace._id).eq("type", "website"),
      )
      .order("desc")
      .take(50);
  },
});

export const listCrawlPages = query({
  args: {
    sourceId: v.id("kbSources"),
  },
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceMember(ctx);
    const source = await ctx.db.get(args.sourceId);
    if (
      !source ||
      source.workspaceId !== workspace._id ||
      source.type !== "website"
    ) {
      throw new ConvexError("Website source not found");
    }

    return await ctx.db
      .query("crawlPages")
      .withIndex("by_sourceId_and_status", (q) =>
        q.eq("sourceId", args.sourceId),
      )
      .take(200);
  },
});

export const startWebsiteCrawl = mutation({
  args: {
    url: v.string(),
    maxPages: v.optional(v.number()),
    maxDepth: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Id<"kbSources">> => {
    const { workspace } = await requireWorkspaceAdmin(ctx);

    const parsed = validateCrawlUrl(args.url);
    const maxPages = resolveCrawlPageBudget(workspace, args.maxPages);
    const maxDepth = resolveMaxDepth(args.maxDepth);
    await enforceRateLimit(ctx, "crawlStart", workspace._id);

    const seedUrl = parsed.toString();
    const now = Date.now();

    const sourceId = await ctx.db.insert("kbSources", {
      workspaceId: workspace._id,
      type: "website",
      name: parsed.hostname,
      url: seedUrl,
      status: "processing",
      pagesTotal: 1,
      pagesCrawled: 0,
      pagesReady: 0,
      maxPages,
      crawlStartedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    const sourceDoc = await ctx.db.get(sourceId);
    if (sourceDoc) {
      await syncKbSourceInsert(ctx, sourceDoc);
    }

    const pageId = await ctx.db.insert("crawlPages", {
      workspaceId: workspace._id,
      sourceId,
      url: seedUrl,
      status: "queued",
      createdAt: now,
    });

    await enqueueCrawlPage(ctx, {
      workspaceId: workspace._id,
      sourceId,
      pageId,
      url: seedUrl,
      depth: 0,
      maxDepth,
      maxPages,
      rootOrigin: parsed.origin,
    });

    return sourceId;
  },
});

export const recrawlWebsiteSource = mutation({
  args: {
    sourceId: v.id("kbSources"),
    maxPages: v.optional(v.number()),
    maxDepth: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceAdmin(ctx);

    const source = await ctx.db.get(args.sourceId);
    if (
      !source ||
      source.workspaceId !== workspace._id ||
      source.type !== "website" ||
      !source.url
    ) {
      throw new ConvexError("Website source not found");
    }

    const parsed = validateCrawlUrl(source.url);
    // Re-crawls reuse the previous budget, clamped to the current plan.
    const maxPages = resolveCrawlPageBudget(
      workspace,
      args.maxPages,
      source.maxPages ?? 15,
    );
    const maxDepth = resolveMaxDepth(args.maxDepth);
    await enforceRateLimit(ctx, "crawlStart", workspace._id);

    const now = Date.now();

    // Old pages are purged in batches; anything created before `now` belongs
    // to the previous run and is ignored by the counters below.
    await ctx.scheduler.runAfter(0, internal.crawler.purgeCrawlPages, {
      sourceId: source._id,
      createdBefore: now,
    });

    await ctx.db.patch(source._id, {
      status: "processing",
      errorMessage: undefined,
      pagesTotal: 1,
      pagesCrawled: 0,
      pagesReady: 0,
      maxPages,
      crawlStartedAt: now,
      updatedAt: now,
    });

    const seedUrl = parsed.toString();
    const pageId = await ctx.db.insert("crawlPages", {
      workspaceId: workspace._id,
      sourceId: source._id,
      url: seedUrl,
      status: "queued",
      createdAt: now,
    });

    await enqueueCrawlPage(ctx, {
      workspaceId: workspace._id,
      sourceId: source._id,
      pageId,
      url: seedUrl,
      depth: 0,
      maxDepth,
      maxPages,
      rootOrigin: parsed.origin,
    });
  },
});

export const deleteWebsiteSource = mutation({
  args: {
    sourceId: v.id("kbSources"),
  },
  handler: async (ctx, args) => {
    const { workspace } = await requireWorkspaceAdmin(ctx);

    const source = await ctx.db.get(args.sourceId);
    if (
      !source ||
      source.workspaceId !== workspace._id ||
      source.type !== "website"
    ) {
      throw new ConvexError("Website source not found");
    }

    await ctx.db.delete(source._id);
    await syncKbSourceDelete(ctx, source);

    await ctx.scheduler.runAfter(0, internal.crawler.purgeCrawlPages, {
      sourceId: source._id,
      createdBefore: Number.MAX_SAFE_INTEGER,
    });
  },
});

/**
 * Deletes a source's crawl pages (and their RAG entries) created before
 * `createdBefore`, one batch per transaction, rescheduling until done.
 */
export const purgeCrawlPages = internalMutation({
  args: {
    sourceId: v.id("kbSources"),
    createdBefore: v.number(),
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const page = await ctx.db
      .query("crawlPages")
      .withIndex("by_sourceId_and_status", (q) =>
        q.eq("sourceId", args.sourceId),
      )
      .paginate({ numItems: PURGE_BATCH_SIZE, cursor: args.cursor ?? null });

    for (const crawlPage of page.page) {
      if (crawlPage.createdAt >= args.createdBefore) continue;
      if (crawlPage.ragEntryId) {
        await ctx.scheduler.runAfter(0, internal.rag.deleteRagEntry, {
          entryId: crawlPage.ragEntryId,
        });
      }
      await ctx.db.delete(crawlPage._id);
    }

    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.crawler.purgeCrawlPages, {
        sourceId: args.sourceId,
        createdBefore: args.createdBefore,
        cursor: page.continueCursor,
      });
    }
  },
});

export const markCrawlPageCrawling = internalMutation({
  args: {
    pageId: v.id("crawlPages"),
  },
  handler: async (ctx, args) => {
    const page = await ctx.db.get(args.pageId);
    if (!page) return;
    await ctx.db.patch(args.pageId, { status: "crawling" });
  },
});

export const enqueueDiscoveredUrls = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    sourceId: v.id("kbSources"),
    urls: v.array(v.string()),
    nextDepth: v.number(),
    maxDepth: v.number(),
    maxPages: v.number(),
    rootOrigin: v.string(),
  },
  handler: async (ctx, args) => {
    const source = await ctx.db.get(args.sourceId);
    if (!source || source.status !== "processing") return;

    // The source's stored budget is authoritative (it is plan-capped at
    // enqueue time); the action-supplied value is only a fallback.
    const budget = Math.min(source.maxPages ?? args.maxPages, args.maxPages);
    const pagesTotal = source.pagesTotal ?? 0;
    let remainingSlots = budget - pagesTotal;
    if (remainingSlots <= 0) return;

    const seenInBatch = new Set<string>();
    let added = 0;

    for (const rawUrl of args.urls) {
      if (remainingSlots <= 0) break;

      let normalizedUrl: string;
      try {
        const parsed = validateCrawlUrl(rawUrl);
        if (parsed.origin !== args.rootOrigin) continue;
        normalizedUrl = parsed.toString();
      } catch {
        continue;
      }

      if (seenInBatch.has(normalizedUrl)) continue;
      seenInBatch.add(normalizedUrl);

      const sameUrlPages = await ctx.db
        .query("crawlPages")
        .withIndex("by_workspaceId_and_url", (q) =>
          q.eq("workspaceId", args.workspaceId).eq("url", normalizedUrl),
        )
        .take(20);
      const alreadyQueued = sameUrlPages.some(
        (p) => p.sourceId === args.sourceId && isFromCurrentRun(p, source),
      );
      if (alreadyQueued) continue;

      remainingSlots--;
      added++;

      const pageId = await ctx.db.insert("crawlPages", {
        workspaceId: args.workspaceId,
        sourceId: args.sourceId,
        url: normalizedUrl,
        status: "queued",
        createdAt: Date.now(),
      });

      await enqueueCrawlPage(ctx, {
        workspaceId: args.workspaceId,
        sourceId: args.sourceId,
        pageId,
        url: normalizedUrl,
        depth: args.nextDepth,
        maxDepth: args.maxDepth,
        maxPages: budget,
        rootOrigin: args.rootOrigin,
      });
    }

    if (added > 0) {
      await ctx.db.patch(args.sourceId, {
        pagesTotal: pagesTotal + added,
        updatedAt: Date.now(),
      });
    }
  },
});

export const onCrawlPageComplete = crawlPool.defineOnComplete({
  context: v.object({
    sourceId: v.id("kbSources"),
    pageId: v.id("crawlPages"),
  }),
  handler: async (ctx, { context, result }) => {
    // Workpool's onComplete ctx is untyped; these ids are validated above.
    const page = (await ctx.db.get(context.pageId)) as Doc<"crawlPages"> | null;
    const source = (await ctx.db.get(context.sourceId)) as Doc<"kbSources"> | null;
    if (!page || !source) return;

    const succeeded = result.kind === "success";

    if (result.kind === "success") {
      const returnValue = result.returnValue as
        | { title?: string; ragEntryId?: string }
        | undefined;
      await ctx.db.patch(context.pageId, {
        status: "ready",
        title: returnValue?.title,
        ragEntryId: returnValue?.ragEntryId,
        errorMessage: undefined,
      });
    } else if (result.kind === "failed") {
      await ctx.db.patch(context.pageId, {
        status: "failed",
        errorMessage: result.error.slice(0, 400),
      });
    } else {
      await ctx.db.patch(context.pageId, {
        status: "failed",
        errorMessage: "Crawl canceled",
      });
    }

    // A page from a previous run finishing late must not move the counters.
    if (!isFromCurrentRun(page, source)) return;

    const now = Date.now();
    if (succeeded) {
      await incrementUsageMeter(ctx, source.workspaceId, "crawlPages", 1, now);
    }

    const pagesTotal = source.pagesTotal ?? 1;
    const pagesCrawled = (source.pagesCrawled ?? 0) + 1;
    const pagesReady = (source.pagesReady ?? 0) + (succeeded ? 1 : 0);
    const finished = pagesCrawled >= pagesTotal;

    await ctx.db.patch(context.sourceId, {
      pagesCrawled,
      pagesReady,
      updatedAt: now,
      ...(finished
        ? {
            status: pagesReady > 0 ? ("ready" as const) : ("failed" as const),
            errorMessage:
              pagesReady === 0 ? "All crawled pages failed to index." : undefined,
          }
        : {}),
    });
  },
});
