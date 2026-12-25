"use client";

import { useAuth } from "@clerk/nextjs";
import { Minus, Plus } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { PLANS, type PlanTier } from "@/convex/lib/plans";
import { LiveDemoWidget } from "./LiveDemoWidget";
import { MarketingFooter } from "./MarketingFooter";
import { MarketingNav } from "./MarketingNav";
import { useIsHydrated } from "./useIsHydrated";

const TIER_ORDER: PlanTier[] = ["free", "pro", "scale"];

const TIER_COPY: Record<
  PlanTier,
  { price: string; cadence: string; summary: string }
> = {
  free: {
    price: "$0",
    cadence: "no end date",
    summary: "For trying it on a small site.",
  },
  pro: {
    price: "$29",
    cadence: "a month",
    summary: "For a support team that wants its own branding.",
  },
  scale: {
    price: "$99",
    cadence: "a month",
    summary: "For high volume and any number of teammates.",
  },
};

const MATRIX_ROWS: {
  label: string;
  values: Record<PlanTier, string | boolean>;
}[] = [
  {
    label: "AI messages a month",
    values: {
      free: PLANS.free.aiMessagesPerMonth.toLocaleString("en-GB"),
      pro: PLANS.pro.aiMessagesPerMonth.toLocaleString("en-GB"),
      scale: PLANS.scale.aiMessagesPerMonth.toLocaleString("en-GB"),
    },
  },
  {
    label: "Team seats",
    values: {
      free: String(PLANS.free.seats),
      pro: String(PLANS.pro.seats),
      scale: "No limit",
    },
  },
  {
    label: "Articles and documents",
    values: {
      free: PLANS.free.kbItems.toLocaleString("en-GB"),
      pro: PLANS.pro.kbItems.toLocaleString("en-GB"),
      scale: PLANS.scale.kbItems.toLocaleString("en-GB"),
    },
  },
  {
    label: "Pages per website crawl",
    values: {
      free: PLANS.free.crawlPagesPerJob.toLocaleString("en-GB"),
      pro: PLANS.pro.crawlPagesPerJob.toLocaleString("en-GB"),
      scale: PLANS.scale.crawlPagesPerJob.toLocaleString("en-GB"),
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
];

const PRICING_FAQS = [
  {
    question: "Who does a subscription belong to?",
    answer:
      "To the workspace, not to one person. Any admin can change the plan, and the new limits apply to everyone in it.",
  },
  {
    question: "What happens when the monthly AI messages run out?",
    answer:
      "The chat stays online. Visitors can still read help articles and write to your team, and people can reply from the inbox. AI replies start again next month, or as soon as an admin upgrades.",
  },
  {
    question: "Can other workspaces see our knowledge base?",
    answer:
      "No. Each workspace has its own search index, and every request is checked on the server against the signed-in organization.",
  },
  {
    question: "Do we need new code on the site after a change?",
    answer:
      "No. The code stays the same when you change plan, colours, messages or common questions.",
  },
];

function MatrixValue({ value }: { value: string | boolean }) {
  if (typeof value === "string") return <span className="data">{value}</span>;
  return value ? (
    "Included"
  ) : (
    <span className="text-muted-foreground">Not included</span>
  );
}

export function PricingPageClient() {
  const hydrated = useIsHydrated();
  const { isSignedIn, isLoaded } = useAuth();
  const showSignedIn = hydrated && isLoaded && isSignedIn;
  const ctaHref = showSignedIn ? "/dashboard/billing" : "/sign-up";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <MarketingNav />
      <main>
        <section className="px-4 pt-14 pb-12 md:px-8 md:pt-20 md:pb-16">
          <h1 className="max-w-[12ch] text-[clamp(48px,9vw,112px)] leading-[0.92] font-semibold tracking-[-0.055em]">
            Start free, pay for volume
          </h1>
          <p className="mt-8 max-w-[52ch] text-[17px] leading-7 text-muted-foreground">
            Every plan includes the chat, the inbox, the knowledge base and
            leads. Larger plans raise the limits.
          </p>
        </section>

        <section
          aria-label="Plans"
          className="grid border-y border-rule lg:grid-cols-3"
        >
          {TIER_ORDER.map((tier) => {
            const copy = TIER_COPY[tier];
            return (
              <div
                key={tier}
                className="flex flex-col border-b border-rule px-4 py-8 last:border-b-0 md:px-8 lg:border-r lg:border-b-0 lg:last:border-r-0"
              >
                <h2 className="text-[17px] font-semibold tracking-[-0.02em]">
                  {PLANS[tier].name}
                </h2>
                <p className="mt-6 flex items-baseline gap-3">
                  <span className="text-[64px] leading-none font-semibold tracking-[-0.05em] tabular-nums">
                    {copy.price}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {copy.cadence}
                  </span>
                </p>
                <p className="mt-5 mb-8 text-[15px] leading-7">{copy.summary}</p>
                <Link
                  href={ctaHref}
                  className={buttonVariants({
                    size: "lg",
                    variant: tier === "free" ? "default" : "outline",
                    className: "mt-auto w-full",
                  })}
                >
                  {showSignedIn ? "Manage in billing" : "Start free"}
                </Link>
              </div>
            );
          })}
        </section>

        <section className="pt-14 md:pt-20">
          <h2 className="px-4 pb-8 text-[clamp(32px,4vw,48px)] leading-none font-semibold tracking-[-0.04em] md:px-8">
            Compare limits
          </h2>
          <div className="overflow-x-auto border-t border-rule">
            <table className="w-full min-w-[620px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-rule">
                  <th
                    scope="col"
                    className="signal-label h-10 px-4 font-normal md:px-8"
                  >
                    Limit
                  </th>
                  {TIER_ORDER.map((tier) => (
                    <th
                      key={tier}
                      scope="col"
                      className="signal-label h-10 w-[20%] px-4 font-normal"
                    >
                      {PLANS[tier].name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATRIX_ROWS.map((row) => (
                  <tr key={row.label} className="border-b border-border">
                    <th
                      scope="row"
                      className="h-12 px-4 font-normal md:px-8"
                    >
                      {row.label}
                    </th>
                    {TIER_ORDER.map((tier) => (
                      <td key={tier} className="px-4">
                        <MatrixValue value={row.values[tier]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="py-14 md:py-20">
          <h2 className="px-4 pb-8 text-[clamp(32px,4vw,48px)] leading-none font-semibold tracking-[-0.04em] md:px-8">
            Questions
          </h2>
          <div className="border-t border-rule">
            {PRICING_FAQS.map((faq) => (
              <details
                key={faq.question}
                className="group border-b border-border"
              >
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 px-4 py-3 text-[17px] tracking-[-0.01em] hover:bg-tile focus-visible:-outline-offset-2 md:px-8 [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <Plus
                    className="size-4 shrink-0 group-open:hidden"
                    aria-hidden
                  />
                  <Minus
                    className="hidden size-4 shrink-0 group-open:block"
                    aria-hidden
                  />
                </summary>
                <p className="max-w-[72ch] px-4 pt-1 pb-6 text-[15px] leading-7 text-muted-foreground md:px-8">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <MarketingFooter />
      <LiveDemoWidget />
    </div>
  );
}
