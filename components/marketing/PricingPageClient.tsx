"use client";

import { PricingTable, useAuth } from "@clerk/nextjs";
import { ArrowRight, Check, ChevronDown, Minus } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { PLANS, type PlanTier } from "@/convex/lib/plans";
import { cn } from "@/lib/utils";
import { LiveDemoWidget } from "./LiveDemoWidget";
import { MarketingFooter } from "./MarketingFooter";
import { MarketingNav } from "./MarketingNav";

const TIER_ORDER: PlanTier[] = ["free", "pro", "scale"];

const TIER_COPY: Record<
  PlanTier,
  { price: string; cadence: string; summary: string; highlight?: boolean }
> = {
  free: {
    price: "$0",
    cadence: "forever",
    summary: "For solo founders and early prototypes testing AI support.",
  },
  pro: {
    price: "$29",
    cadence: "/ month",
    summary: "For growing support teams that need higher quotas and white-label.",
    highlight: true,
  },
  scale: {
    price: "$99",
    cadence: "/ month",
    summary: "For high-volume SaaS teams with unlimited seats and large KBs.",
  },
};

const MATRIX_ROWS: {
  label: string;
  values: Record<PlanTier, string | boolean>;
}[] = [
  {
    label: "AI messages / month",
    values: {
      free: PLANS.free.aiMessagesPerMonth.toLocaleString("en-US"),
      pro: PLANS.pro.aiMessagesPerMonth.toLocaleString("en-US"),
      scale: PLANS.scale.aiMessagesPerMonth.toLocaleString("en-US"),
    },
  },
  {
    label: "Team seats",
    values: {
      free: String(PLANS.free.seats),
      pro: String(PLANS.pro.seats),
      scale: "Unlimited",
    },
  },
  {
    label: "KB documents & articles",
    values: {
      free: PLANS.free.kbItems.toLocaleString("en-US"),
      pro: PLANS.pro.kbItems.toLocaleString("en-US"),
      scale: PLANS.scale.kbItems.toLocaleString("en-US"),
    },
  },
  {
    label: "Website crawl pages / job",
    values: {
      free: PLANS.free.crawlPagesPerJob.toLocaleString("en-US"),
      pro: PLANS.pro.crawlPagesPerJob.toLocaleString("en-US"),
      scale: PLANS.scale.crawlPagesPerJob.toLocaleString("en-US"),
    },
  },
  {
    label: "Remove Resolvd branding",
    values: {
      free: PLANS.free.removeBranding,
      pro: PLANS.pro.removeBranding,
      scale: PLANS.scale.removeBranding,
    },
  },
  {
    label: "Custom widget styling",
    values: {
      free: PLANS.free.customCss,
      pro: PLANS.pro.customCss,
      scale: PLANS.scale.customCss,
    },
  },
  {
    label: "Clerk Org RBAC & Svix sync",
    values: {
      free: true,
      pro: true,
      scale: true,
    },
  },
];

const PRICING_FAQS = [
  {
    id: "org-billing",
    question: "How does Clerk Organization billing work?",
    answer:
      "Subscriptions attach to your Clerk Organization rather than an individual user. When an admin upgrades or changes seats in Clerk's checkout drawer, Svix-verified webhooks sync the new tier and quotas to your Convex workspace automatically.",
  },
  {
    id: "quota-limits",
    question: "What happens if our workspace hits its monthly AI message limit?",
    answer:
      "Your widget stays online and visitors can still browse the Help Center or submit messages into the Shared Team Inbox for human agents. AI auto-replies pause until the next UTC calendar month or until an admin upgrades the workspace plan.",
  },
  {
    id: "tenant-isolation",
    question: "Is our Knowledge Base isolated from other workspaces?",
    answer:
      "Yes. Every workspace has its own RAG vector namespace (ws_<workspaceId>) and every dashboard query derives orgId and tokenIdentifier server-side from the verified Clerk JWT.",
  },
  {
    id: "embed-migration",
    question: "Do I need to re-embed the script if we upgrade or restyle?",
    answer:
      "No. Your <script data-workspace-id=\"...\"> tag never changes. Branding removal, colors, proactive messages, and quick FAQs update live from Dashboard → Customizer.",
  },
] as const;

export function PricingPageClient() {
  const { isSignedIn, isLoaded } = useAuth();
  const [openFaqId, setOpenFaqId] = useState<string | null>(PRICING_FAQS[0].id);

  const ctaHref = isLoaded && isSignedIn ? "/dashboard/billing" : "/sign-up";
  const ctaLabel =
    isLoaded && isSignedIn ? "Manage in Billing" : "Get started free";

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-background text-foreground">
      <MarketingNav />

      <main className="mx-auto max-w-6xl px-6 py-14 lg:py-20">
        {/* Header */}
        <div className="max-w-2xl space-y-3">
          <h1 className="text-4xl font-semibold tracking-[-0.03em] text-foreground sm:text-5xl">
            Predictable workspace pricing that scales with your support volume.
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Start free with 100 AI replies a month, or upgrade your Clerk
            Organization to unlock higher quotas, more seats, and white-label
            widgets.
          </p>
        </div>

        {/* Tier Summary Cards */}
        <section
          aria-label="Plan tiers"
          className="mt-10 grid gap-5 lg:grid-cols-3"
        >
          {TIER_ORDER.map((tier) => {
            const plan = PLANS[tier];
            const copy = TIER_COPY[tier];
            return (
              <div
                key={tier}
                className={cn(
                  "flex flex-col justify-between rounded-2xl border bg-card p-6",
                  copy.highlight
                    ? "border-primary ring-1 ring-primary/20"
                    : "border-border",
                )}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-foreground">
                      {plan.name}
                    </h2>
                    {copy.highlight && (
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                        Most popular
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                      {copy.price}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {copy.cadence}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-muted-foreground">
                    {copy.summary}
                  </p>

                  <ul className="mt-6 space-y-2.5 border-t border-border pt-5 text-sm">
                    <li className="flex items-center gap-2 text-foreground">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      <span className="tabular-nums">
                        {plan.aiMessagesPerMonth.toLocaleString("en-US")} AI
                        messages / mo
                      </span>
                    </li>
                    <li className="flex items-center gap-2 text-foreground">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      <span>
                        {plan.seats === null
                          ? "Unlimited team seats"
                          : `${plan.seats} team seats`}
                      </span>
                    </li>
                    <li className="flex items-center gap-2 text-foreground">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      <span className="tabular-nums">
                        {plan.kbItems.toLocaleString("en-US")} KB articles &amp;
                        docs
                      </span>
                    </li>
                    <li className="flex items-center gap-2 text-foreground">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      <span className="tabular-nums">
                        {plan.crawlPagesPerJob.toLocaleString("en-US")} crawl
                        pages / job
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6">
                  <Link
                    href={ctaHref}
                    className={cn(
                      buttonVariants({
                        variant: copy.highlight ? "default" : "outline",
                        size: "lg",
                      }),
                      "w-full",
                    )}
                  >
                    {ctaLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </section>

        {/* Feature Comparison Matrix */}
        <section className="mt-16 space-y-5">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Compare plan limits
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              All quotas are enforced server-side per workspace in real time.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="px-5 py-3.5 font-medium text-muted-foreground">
                    Capability
                  </th>
                  {TIER_ORDER.map((tier) => (
                    <th
                      key={tier}
                      className="px-5 py-3.5 font-semibold text-foreground"
                    >
                      {PLANS[tier].name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {MATRIX_ROWS.map((row) => (
                  <tr key={row.label} className="hover:bg-muted/20">
                    <td className="px-5 py-3.5 font-medium text-foreground">
                      {row.label}
                    </td>
                    {TIER_ORDER.map((tier) => {
                      const val = row.values[tier];
                      return (
                        <td
                          key={tier}
                          className="px-5 py-3.5 tabular-nums text-muted-foreground"
                        >
                          {typeof val === "boolean" ? (
                            val ? (
                              <span className="inline-flex items-center gap-1.5 text-foreground">
                                <Check className="h-4 w-4 text-primary" />
                                <span className="sr-only">Included</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center text-muted-foreground/50">
                                <Minus className="h-4 w-4" />
                                <span className="sr-only">Not included</span>
                              </span>
                            )
                          ) : (
                            <span className="font-medium text-foreground">
                              {val}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Clerk Organization PricingTable */}
        <section className="mt-16 rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-foreground">
                Organization Checkout
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Subscribe or switch plans directly with Clerk Organization
                Billing.
              </p>
            </div>
            {!isSignedIn && isLoaded && (
              <Link
                href="/sign-in"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Sign in to subscribe
              </Link>
            )}
          </div>

          <PricingTable for="organization" />
        </section>

        {/* Animated FAQ Accordion */}
        <section className="mt-16 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Frequently asked questions
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Answers on billing, quota enforcement, and multi-tenant isolation.
            </p>
          </div>

          <div className="divide-y divide-border rounded-2xl border border-border bg-card lg:col-span-8">
            {PRICING_FAQS.map((faq) => {
              const isOpen = openFaqId === faq.id;
              const panelId = `faq-panel-${faq.id}`;
              return (
                <div key={faq.id} className="px-6 py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() =>
                      setOpenFaqId((prev) => (prev === faq.id ? null : faq.id))
                    }
                    className="flex w-full items-center justify-between gap-4 py-1 text-left"
                  >
                    <span className="text-sm font-semibold text-foreground">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
                        isOpen && "rotate-180 text-foreground",
                      )}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pb-2 pt-2 text-sm leading-relaxed text-muted-foreground">
                          {faq.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <MarketingFooter />
      <LiveDemoWidget />
      </div>
    </MotionConfig>
  );
}
