import { createThread, saveMessage } from "@convex-dev/agent";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, query } from "./_generated/server";
import {
  syncArticleInsert,
  syncConversationInsert,
  syncLeadUpdate,
} from "./lib/aggregates";
import { upsertLead } from "./lib/leads";
import { defaultWidgetSettings } from "./lib/widgetDefaults";

export const DEMO_CLERK_ORG_ID = "org_resolvd_demo";
export const DEMO_WORKSPACE_SLUG = "resolvd-demo";
export const DEMO_WORKSPACE_NAME = "Resolvd Demo";

const DEMO_SYSTEM_PROMPT = [
  "You are the Resolvd AI Support Assistant on the public Resolvd product showcase.",
  "Answer questions clearly and concisely using the workspace knowledge base.",
  "Highlight Resolvd's core capabilities when relevant: multi-tenant Clerk Organizations,",
  "Convex-backed RAG citations, website crawling, one-line embeddable iframe widget,",
  "real-time shared team inbox with live presence and one-click human takeover, lead capture,",
  "and Free / Pro / Scale plans.",
].join(" ");

const DEMO_ARTICLES = [
  {
    title: "Getting Started with Resolvd",
    slug: "getting-started-with-resolvd",
    category: "Setup",
    isPopular: true,
    isPublished: true,
    contentMarkdown: `# Getting Started with Resolvd

Resolvd turns your helpdesk articles, uploaded PDFs, and documentation site into a streaming AI support widget in minutes.

## 1. Create your workspace
Sign in with Clerk and select or create an Organization. Each Clerk Organization maps 1:1 to an isolated Convex workspace with role-based access (\`org:admin\` and \`org:member\`).

## 2. Train your Knowledge Base
- **Articles:** Write markdown helpdesk articles with instant RAG indexing.
- **Documents:** Upload \`.md\`, \`.txt\`, or \`.pdf\` files.
- **Website Crawler:** Point the SSRF-guarded crawler at your public docs URL.

## 3. Embed the widget
Copy your workspace's single \`<script>\` tag from **Dashboard → Install** and paste it before \`</body>\`, or use the Next.js \`<Script>\` component.`,
  },
  {
    title: "How RAG Knowledge Base & Citations Work",
    slug: "how-rag-knowledge-base-works",
    category: "AI & Knowledge",
    isPopular: true,
    isPublished: true,
    contentMarkdown: `# How RAG Knowledge Base & Citations Work

Every workspace has an isolated vector namespace (\`ws_<workspaceId>\`) powered by \`@convex-dev/rag\` and OpenRouter embeddings.

## Grounded answers with clickable sources
When a visitor asks a question in the widget:
1. Resolvd retrieves the top matching chunks from your published articles, uploaded documents, and crawled pages.
2. The AI agent streams a token-by-token response via \`@convex-dev/agent\`.
3. Every cited source is attached as a clickable citation pill so visitors can read the full Help Center article without leaving the widget.`,
  },
  {
    title: "One-Click Human Takeover & Live Presence",
    slug: "human-takeover-and-live-presence",
    category: "Team Inbox",
    isPopular: true,
    isPublished: true,
    contentMarkdown: `# One-Click Human Takeover & Live Presence

AI and human agents share a single durable conversation thread in the **Shared Team Inbox**.

## Seamless handoff
- **Live Presence:** See which teammates are viewing a thread and when a visitor is typing in real time.
- **Take Over:** Click **Take Over** in the thread header to switch the conversation from \`AI\` to \`Human\` mode. The visitor immediately sees a *"Connected with [Agent]"* banner.
- **Hand Back to AI:** Return the thread to AI mode anytime with one click.`,
  },
  {
    title: "Plans, Quotas & Clerk Billing",
    slug: "plans-quotas-and-billing",
    category: "Billing",
    isPopular: false,
    isPublished: true,
    contentMarkdown: `# Plans, Quotas & Clerk Billing

Resolvd offers three organization tiers managed through Clerk Billing:

| Feature | Free | Pro | Scale |
|---|---|---|---|
| AI Messages / month | 100 | 2,500 | 25,000 |
| Team Seats | 2 | 10 | Unlimited |
| KB Documents & Articles | 10 | 100 | 1,000 |
| Crawl Pages / job | 10 | 100 | 1,000 |
| Remove Resolvd Branding | No | Yes | Yes |

Upgrades and seat changes sync automatically via Svix-verified Clerk webhooks.`,
  },
] as const;

const DEMO_CONVERSATIONS = [
  {
    visitorSessionId: "demo_visitor_maya",
    visitorName: "Maya Chen",
    visitorEmail: "maya@acme.dev",
    mode: "ai" as const,
    status: "open" as const,
    unreadCount: 1,
    leadSource: "chat" as const,
    leadStatus: "new" as const,
    notes: "Interested in Pro plan for a 6-person support team.",
    userPrompt: "How does human takeover work when the AI isn't sure?",
    assistantReply:
      "Any teammate can click Take Over in the Shared Inbox to switch the thread from AI to Human mode without losing message history. Visitors immediately see a live connection banner and typing indicators.",
  },
  {
    visitorSessionId: "demo_visitor_liam",
    visitorName: "Liam Patel",
    visitorEmail: "liam@northstar.io",
    mode: "human" as const,
    status: "open" as const,
    unreadCount: 0,
    leadSource: "widget_gate" as const,
    leadStatus: "contacted" as const,
    notes: "Requested Next.js App Router embed instructions.",
    userPrompt: "Can we embed the widget in a Next.js 16 App Router app?",
    assistantReply:
      "Yes! Use the Next.js <Script strategy=\"afterInteractive\" /> snippet from Dashboard → Install. It loads our ~3KB loader and mounts an isolated iframe with zero style conflicts.",
  },
] as const;

/**
 * Public read-only lookup for the seeded demo workspace used by the landing
 * page's live embedded widget.
 */
export const getDemoWorkspace = query({
  args: {},
  handler: async (ctx) => {
    const workspace = await ctx.db
      .query("workspaces")
      .withIndex("by_slug", (q) => q.eq("slug", DEMO_WORKSPACE_SLUG))
      .unique();

    if (!workspace) {
      return null;
    }

    return {
      workspaceId: workspace._id,
      name: workspace.name,
      slug: workspace.slug,
    };
  },
});

/**
 * Idempotently seeds a demo workspace with sample articles, widget config,
 * conversations, and leads for the public landing page widget.
 *
 * Run via: `npx convex run seed:seedDemoWorkspace`
 */
export const seedDemoWorkspace = internalMutation({
  args: {
    clerkOrgId: v.optional(v.string()),
    skipRagSync: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const targetClerkOrgId = args.clerkOrgId?.trim() || DEMO_CLERK_ORG_ID;
    const isDefaultDemo = targetClerkOrgId === DEMO_CLERK_ORG_ID;

    let workspace = await ctx.db
      .query("workspaces")
      .withIndex("by_clerkOrgId", (q) => q.eq("clerkOrgId", targetClerkOrgId))
      .unique();

    let workspaceId: Id<"workspaces">;
    let workspaceSlug: string;
    let alreadySeeded = true;

    if (workspace) {
      workspaceId = workspace._id;
      workspaceSlug = workspace.slug;
    } else {
      alreadySeeded = false;
      workspaceSlug = isDefaultDemo
        ? DEMO_WORKSPACE_SLUG
        : targetClerkOrgId.toLowerCase();
      workspaceId = await ctx.db.insert("workspaces", {
        clerkOrgId: targetClerkOrgId,
        name: DEMO_WORKSPACE_NAME,
        slug: workspaceSlug,
        planTier: "pro",
        subscriptionStatus: "active",
        aiModel: "openrouter/free",
        systemPrompt: DEMO_SYSTEM_PROMPT,
        createdAt: now,
        updatedAt: now,
      });
      workspace = await ctx.db.get(workspaceId);
    }

    const existingConfig = await ctx.db
      .query("widgetConfigs")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
      .unique();

    if (!existingConfig) {
      const defaults = defaultWidgetSettings(DEMO_WORKSPACE_NAME);
      await ctx.db.insert("widgetConfigs", {
        ...defaults,
        workspaceId,
        title: "Resolvd Assistant",
        subtitle: "Ask anything about Resolvd — AI support, RAG, or pricing.",
        soundEnabled: false,
        proactiveEnabled: true,
        proactiveDelaySeconds: 6,
        proactiveMessage:
          "Want to see Resolvd in action? Ask me how RAG & human takeover work.",
        leadGateEnabled: false,
        faqs: [
          {
            question: "How does Resolvd isolate tenant data?",
            answer:
              "Every Clerk Organization maps 1:1 to a Convex workspace with server-derived auth and isolated RAG vector namespaces.",
          },
          {
            question: "How do I embed the widget on Next.js?",
            answer:
              "Copy the next/script snippet from Dashboard → Install. It mounts an isolated iframe in one line.",
          },
          {
            question: "Can a human agent take over from AI?",
            answer:
              "Yes — click Take Over in the Shared Inbox to reply directly in the same thread with live presence.",
          },
        ],
        hideBranding: false,
        updatedAt: now,
      });
    }

    let seededArticles = 0;
    for (const article of DEMO_ARTICLES) {
      const existingArticle = await ctx.db
        .query("articles")
        .withIndex("by_workspaceId_and_slug", (q) =>
          q.eq("workspaceId", workspaceId).eq("slug", article.slug),
        )
        .unique();

      if (existingArticle) continue;

      const articleId = await ctx.db.insert("articles", {
        workspaceId,
        title: article.title,
        slug: article.slug,
        category: article.category,
        contentMarkdown: article.contentMarkdown,
        isPopular: article.isPopular,
        isPublished: article.isPublished,
        createdAt: now,
        updatedAt: now,
      });

      const doc = await ctx.db.get(articleId);
      if (doc) {
        await syncArticleInsert(ctx, doc);
      }

      if (!args.skipRagSync) {
        await ctx.scheduler.runAfter(0, internal.articles.syncArticleToRag, {
          articleId,
        });
      }
      seededArticles += 1;
    }

    let seededConversations = 0;
    for (let i = 0; i < DEMO_CONVERSATIONS.length; i += 1) {
      const sample = DEMO_CONVERSATIONS[i];
      const existingConversation = await ctx.db
        .query("conversations")
        .withIndex("by_workspaceId_and_visitorSessionId", (q) =>
          q
            .eq("workspaceId", workspaceId)
            .eq("visitorSessionId", sample.visitorSessionId),
        )
        .first();

      if (existingConversation) continue;

      const threadId = await createThread(ctx, components.agent, {
        userId: sample.visitorSessionId,
        title: sample.visitorName,
      });

      const messageAt = now - (DEMO_CONVERSATIONS.length - i) * 60_000;
      const conversationId = await ctx.db.insert("conversations", {
        workspaceId,
        threadId,
        visitorSessionId: sample.visitorSessionId,
        visitorName: sample.visitorName,
        visitorEmail: sample.visitorEmail,
        status: sample.status,
        mode: sample.mode,
        unreadCount: sample.unreadCount,
        lastMessagePreview: sample.assistantReply.slice(0, 140),
        lastMessageAt: messageAt,
        createdAt: messageAt - 30_000,
      });

      const convDoc = await ctx.db.get(conversationId);
      if (convDoc) {
        await syncConversationInsert(ctx, convDoc);
      }

      await saveMessage(ctx, components.agent, {
        threadId,
        prompt: sample.userPrompt,
      });
      await saveMessage(ctx, components.agent, {
        threadId,
        agentName:
          sample.mode === "human" ? "Resolvd Team" : "Resolvd Assistant",
        order: "next",
        message: {
          role: "assistant",
          content: sample.assistantReply,
        },
      });

      const leadId = await upsertLead(ctx, {
        workspaceId,
        conversationId,
        source: sample.leadSource,
        contact: {
          name: sample.visitorName,
          email: sample.visitorEmail,
        },
        notes: sample.notes,
      });

      if (sample.leadStatus !== "new") {
        const beforeLead = await ctx.db.get(leadId);
        await ctx.db.patch(leadId, {
          status: sample.leadStatus,
          updatedAt: now,
        });
        const afterLead = await ctx.db.get(leadId);
        if (beforeLead && afterLead) {
          await syncLeadUpdate(ctx, beforeLead, afterLead);
        }
      }

      seededConversations += 1;
    }

    return {
      workspaceId,
      slug: workspaceSlug,
      alreadySeeded,
      seededArticles,
      seededConversations,
    };
  },
});
