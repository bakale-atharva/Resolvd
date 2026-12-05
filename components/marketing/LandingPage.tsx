"use client";

import { useAuth } from "@clerk/nextjs";
import { ArrowRight, Check, ExternalLink } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { InteractiveHeroPreview } from "./InteractiveHeroPreview";
import { LiveDemoWidget } from "./LiveDemoWidget";
import { MarketingFooter } from "./MarketingFooter";
import { MarketingNav } from "./MarketingNav";
import { useIsHydrated } from "./useIsHydrated";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export function LandingPage() {
  const hydrated = useIsHydrated();
  const { isSignedIn, isLoaded } = useAuth();
  const showSignedIn = hydrated && isLoaded && isSignedIn;
  const primaryHref = showSignedIn ? "/dashboard" : "/sign-up";
  const primaryLabel = showSignedIn ? "Open Dashboard" : "Start free workspace";

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-background text-foreground">
      <MarketingNav />

      <main>
        {/* First Viewport: Editorial Thesis + Interactive Product Preview */}
        <section className="mx-auto max-w-6xl px-6 pb-20 pt-14 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
              className="space-y-6 lg:col-span-5"
            >
              <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl">
                AI support grounded in your docs, with one-click human
                takeover.
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-muted-foreground">
                Resolvd turns your helpdesk articles, uploaded PDFs, and crawled
                documentation into a streaming support widget backed by a
                real-time team inbox.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={primaryHref}
                  className={buttonVariants({ variant: "default", size: "lg" })}
                >
                  {primaryLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/pricing"
                  className={buttonVariants({ variant: "outline", size: "lg" })}
                >
                  View pricing
                </Link>
              </div>

              <p className="text-xs text-muted-foreground">
                Free tier includes 100 AI messages/mo and 2 team seats. No
                credit card required.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT }}
              className="lg:col-span-7"
            >
              <InteractiveHeroPreview />
            </motion.div>
          </div>
        </section>

        {/* Feature Bento */}
        <section
          id="features"
          className="border-t border-border bg-card/50 py-20"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl space-y-3">
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-foreground">
                Built as one reactive workspace, not stitched-together tools.
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Every Clerk Organization maps 1:1 to an isolated Convex
                workspace with real-time queries, durable agent threads, and
                server-enforced quotas.
              </p>
            </div>

            <div className="mt-10 grid gap-5 lg:grid-cols-12">
              {/* Cell 1: Wide — Knowledge Base & Crawler */}
              <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 lg:col-span-7">
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold tracking-tight text-foreground">
                    Workspace-isolated RAG &amp; SSRF-guarded crawler
                  </h3>
                  <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
                    Publish markdown articles, drop in{" "}
                    <span className="font-mono text-xs text-foreground">
                      .md
                    </span>
                    ,{" "}
                    <span className="font-mono text-xs text-foreground">
                      .txt
                    </span>
                    , or{" "}
                    <span className="font-mono text-xs text-foreground">
                      .pdf
                    </span>{" "}
                    files, or crawl public docs with bounded concurrency.
                  </p>
                </div>

                <div className="mt-6 space-y-2.5 rounded-xl border border-border bg-background p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-muted-foreground">
                      namespace: ws_k57aqqbksa1ex
                    </span>
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                      Retrieval ready
                    </span>
                  </div>
                  <div className="space-y-2">
                    {[
                      { title: "Getting Started with Resolvd", score: "0.94" },
                      {
                        title: "How RAG Knowledge Base Works",
                        score: "0.89",
                      },
                      { title: "Human Takeover & Presence", score: "0.84" },
                    ].map((chunk) => (
                      <div
                        key={chunk.title}
                        className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-foreground">
                          {chunk.title}
                        </span>
                        <span className="font-mono tabular-nums text-primary">
                          {chunk.score}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Cell 2: Narrow — Shared Team Inbox */}
              <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 lg:col-span-5">
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold tracking-tight text-foreground">
                    Real-time shared team inbox
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    O(log n) aggregate filter counts, live teammate presence,
                    and bidirectional typing indicators.
                  </p>
                </div>

                <div className="mt-6 space-y-2 rounded-xl border border-border bg-background p-4">
                  {[
                    { label: "All open", count: 14, active: true },
                    { label: "Unread", count: 3, active: false },
                    { label: "Unassigned", count: 2, active: false },
                    { label: "Assigned to me", count: 5, active: false },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-xs"
                    >
                      <span
                        className={
                          row.active
                            ? "font-semibold text-foreground"
                            : "text-muted-foreground"
                        }
                      >
                        {row.label}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 font-mono tabular-nums text-[11px] text-foreground">
                        {row.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cell 3: Narrow — Lead Pipeline */}
              <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 lg:col-span-5">
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold tracking-tight text-foreground">
                    Lead capture &amp; CSV pipeline
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Deduplicated contacts captured from widget gates and chat
                    sessions, searchable and exportable to CSV.
                  </p>
                </div>

                <div className="mt-6 space-y-2 rounded-xl border border-border bg-background p-4 text-xs">
                  {[
                    {
                      name: "Maya Chen",
                      email: "maya@acme.dev",
                      status: "new",
                    },
                    {
                      name: "Liam Patel",
                      email: "liam@northstar.io",
                      status: "contacted",
                    },
                    {
                      name: "Sora Takahashi",
                      email: "sora@kuro.jp",
                      status: "closed",
                    },
                  ].map((lead) => (
                    <div
                      key={lead.email}
                      className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {lead.name}
                        </p>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                          {lead.email}
                        </p>
                      </div>
                      <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium capitalize text-foreground">
                        {lead.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cell 4: Wide — Customizer & Billing */}
              <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 lg:col-span-7">
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold tracking-tight text-foreground">
                    Live widget customizer &amp; Clerk Organization billing
                  </h3>
                  <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
                    Tune colors, radii, proactive dwell bubbles, and quick FAQs
                    with a live iframe preview, backed by webhook-synced plan
                    quotas.
                  </p>
                </div>

                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {[
                    {
                      tier: "Free",
                      quota: "100 AI msgs",
                      seats: "2 seats",
                    },
                    {
                      tier: "Pro",
                      quota: "2,500 AI msgs",
                      seats: "10 seats",
                    },
                    {
                      tier: "Scale",
                      quota: "25,000 AI msgs",
                      seats: "Unlimited seats",
                    },
                  ].map((plan) => (
                    <div
                      key={plan.tier}
                      className="rounded-xl border border-border bg-background p-3.5"
                    >
                      <p className="text-sm font-semibold text-foreground">
                        {plan.tier}
                      </p>
                      <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                        <li className="flex items-center gap-1.5">
                          <Check className="h-3.5 w-3.5 text-primary" />
                          <span className="tabular-nums">{plan.quota}</span>
                        </li>
                        <li className="flex items-center gap-1.5">
                          <Check className="h-3.5 w-3.5 text-primary" />
                          <span>{plan.seats}</span>
                        </li>
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA Band */}
        <section className="mx-auto max-w-6xl px-6 py-20">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-primary px-8 py-10 text-primary-foreground sm:flex-row sm:items-center">
            <div className="max-w-xl space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Try the live widget in the bottom-right corner, or launch your
                own workspace.
              </h2>
              <p className="text-sm text-primary-foreground/85">
                It is connected to the seeded demo workspace and streaming real
                answers from our Knowledge Base.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={primaryHref}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary-foreground px-4 text-sm font-medium text-primary transition-colors hover:bg-primary-foreground/90"
              >
                {primaryLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/demo-host"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-primary-foreground/30 px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-foreground/10"
              >
                Demo Host
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
      <LiveDemoWidget />
      </div>
    </MotionConfig>
  );
}
