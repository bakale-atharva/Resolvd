"use client";

import {
  Check,
  Code2,
  Copy,
  FileText,
  Globe,
  Inbox,
  MessageSquare,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/utils";

type PreviewMode = "widget" | "inbox" | "embed";

const SAMPLE_PROMPTS = [
  {
    id: "rag",
    question: "How does tenant isolation work?",
    answer:
      "Every Clerk Organization maps 1:1 to a Convex workspace. Vector embeddings live in an isolated ws_<workspaceId> namespace, and every query derives orgId server-side from the verified JWT.",
    citations: [
      { label: "Multi-Tenancy Architecture", type: "article" as const },
      { label: "docs.resolvd.app/security", type: "website" as const },
    ],
  },
  {
    id: "takeover",
    question: "Can a teammate take over mid-chat?",
    answer:
      "Yes. Click Take Over in the Shared Inbox to switch the conversation from AI to Human mode. Both modes share the same durable thread, and visitors see live typing indicators immediately.",
    citations: [
      { label: "Human Takeover & Presence", type: "article" as const },
    ],
  },
  {
    id: "embed",
    question: "Will the widget clash with our CSS?",
    answer:
      "No. The ~3KB loader mounts an isolated iframe with zero style leakage. Appearance, proactive dwell messages, and lead capture gates update live from your dashboard.",
    citations: [
      { label: "Embed Guide (Next.js & HTML)", type: "document" as const },
    ],
  },
] as const;

const EMBED_SNIPPETS = {
  html: `<script
  src="https://resolvd.app/widget.js"
  data-workspace-id="k57aqqbksa1ex58d1tyj0xzkn58kgh87"
  defer
></script>`,
  nextjs: `import Script from "next/script";

<Script
  src="https://resolvd.app/widget.js"
  data-workspace-id="k57aqqbksa1ex58d1tyj0xzkn58kgh87"
  strategy="afterInteractive"
/>`,
} as const;

export function InteractiveHeroPreview() {
  const [mode, setMode] = useState<PreviewMode>("widget");
  const [selectedPromptId, setSelectedPromptId] = useState<string>("rag");
  const [inboxMode, setInboxMode] = useState<"ai" | "human">("ai");
  const [embedLang, setEmbedLang] = useState<"html" | "nextjs">("html");
  const [copied, setCopied] = useState(false);

  const activePrompt =
    SAMPLE_PROMPTS.find((p) => p.id === selectedPromptId) ?? SAMPLE_PROMPTS[0];

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(EMBED_SNIPPETS[embedLang]);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      {/* Window chrome + mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/40 px-4 py-3">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-border" />
          <span className="h-2.5 w-2.5 rounded-full bg-border" />
          <span className="h-2.5 w-2.5 rounded-full bg-border" />
        </div>

        <div
          role="tablist"
          aria-label="Interactive product preview"
          className="flex items-center gap-1 rounded-lg bg-muted p-1"
        >
          {(
            [
              { id: "widget", label: "Widget", icon: MessageSquare },
              { id: "inbox", label: "Inbox", icon: Inbox },
              { id: "embed", label: "Embed", icon: Code2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={cn(
                  "relative flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="hero-preview-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-card shadow-xs"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Preview body */}
      <div className="min-h-[340px] p-5">
        <AnimatePresence mode="wait">
          {mode === "widget" && (
            <motion.div
              key="widget"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_PROMPTS.map((item) => {
                  const selected = item.id === activePrompt.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedPromptId(item.id)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {item.question}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3 rounded-xl border border-border bg-background p-4">
                <div className="flex justify-end">
                  <div className="max-w-[82%] rounded-xl rounded-br-xs bg-primary px-3.5 py-2 text-xs leading-relaxed text-primary-foreground">
                    {activePrompt.question}
                  </div>
                </div>

                <motion.div
                  key={activePrompt.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Sparkles className="h-3.5 w-3.5" />
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs leading-relaxed text-foreground">
                        {activePrompt.answer}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activePrompt.citations.map((c) => (
                          <span
                            key={c.label}
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                          >
                            {c.type === "website" ? (
                              <Globe className="h-3 w-3 text-primary" />
                            ) : (
                              <FileText className="h-3 w-3 text-primary" />
                            )}
                            {c.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}

          {mode === "inbox" && (
            <motion.div
              key="inbox"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    MC
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Maya Chen · acme.dev
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      2 teammates viewing ·{" "}
                      <span className="font-medium text-foreground">
                        {inboxMode === "ai" ? "AI Mode" : "Human Mode"}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setInboxMode((prev) => (prev === "ai" ? "human" : "ai"))
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    inboxMode === "ai"
                      ? "bg-primary text-primary-foreground hover:bg-primary/90"
                      : "border border-border bg-card text-foreground hover:bg-muted",
                  )}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {inboxMode === "ai" ? "Take Over" : "Hand Back to AI"}
                </button>
              </div>

              <div className="space-y-2.5 rounded-xl border border-border bg-background p-4">
                <div className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-foreground">
                  <span className="font-medium">Maya:</span> Can we import our
                  PDF onboarding pack and crawl our docs subdomain?
                </div>
                <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground">
                  <span className="font-medium text-primary">
                    Resolvd AI:
                  </span>{" "}
                  Yes — upload PDFs in Knowledge Base → Documents and run the
                  website crawler with automatic RAG indexing.
                </div>

                <AnimatePresence>
                  {inboxMode === "human" && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-1 flex items-center justify-between rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-foreground">
                        <span>
                          Connected with <strong>Alex (Support Lead)</strong> —
                          AI paused for this thread.
                        </span>
                        <span className="font-mono text-[11px] text-primary">
                          LIVE
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}

          {mode === "embed" && (
            <motion.div
              key="embed"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
                  {(["html", "nextjs"] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setEmbedLang(lang)}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                        embedLang === lang
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {lang === "html" ? "Plain HTML" : "Next.js"}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-primary" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy snippet
                    </>
                  )}
                </button>
              </div>

              <pre className="overflow-x-auto rounded-xl border border-border bg-muted/50 p-4 font-mono text-xs leading-relaxed text-foreground">
                <code>{EMBED_SNIPPETS[embedLang]}</code>
              </pre>

              <p className="text-xs text-muted-foreground">
                Live widget ping verification confirms installation automatically
                from{" "}
                <span className="font-mono text-foreground">
                  /dashboard/install
                </span>
                .
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
