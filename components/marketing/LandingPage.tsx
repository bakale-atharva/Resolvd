"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { PLANS } from "@/convex/lib/plans";
import { LiveDemoWidget } from "./LiveDemoWidget";
import { MarketingFooter } from "./MarketingFooter";
import { MarketingNav } from "./MarketingNav";
import { ProductPreview } from "./ProductPreview";
import { SignalField } from "./SignalField";
import { useIsHydrated } from "./useIsHydrated";

const FEATURES = [
  {
    title: "Answers from what you wrote",
    body: "Publish articles, upload Markdown, text or PDF files, or crawl your documentation site. The AI answers from those and shows its sources.",
  },
  {
    title: "One inbox for the team",
    body: "Every conversation arrives live. See who is viewing and who is typing, assign it to someone, and take over from the AI with one button.",
  },
  {
    title: "Leads you can work through",
    body: "Ask visitors for contact details before they chat, or import a CSV. Search, filter, take notes, track status and export.",
  },
  {
    title: "A chat that matches your site",
    body: "Set colours, corners, position, an opening message and common questions. Changes go live without touching the code on your site.",
  },
];

export function LandingPage() {
  const hydrated = useIsHydrated();
  const { isSignedIn, isLoaded } = useAuth();
  const showSignedIn = hydrated && isLoaded && isSignedIn;
  const primaryHref = showSignedIn ? "/dashboard" : "/sign-up";
  const primaryLabel = showSignedIn ? "Open dashboard" : "Start free";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <MarketingNav />
      <main>
        <section className="px-4 pt-14 pb-12 md:px-8 md:pt-20 md:pb-16">
          <h1 className="max-w-[11ch] text-[clamp(52px,10vw,128px)] leading-[0.9] font-semibold tracking-[-0.055em]">
            Support that has read your docs
          </h1>
          <div className="mt-10 flex flex-wrap items-end justify-between gap-x-16 gap-y-8">
            <p className="max-w-[48ch] text-[17px] leading-7 text-muted-foreground">
              Resolvd puts an AI chat on your site that answers from your own
              articles and documents. When a question needs a person, your team
              takes over in the same conversation.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href={primaryHref} className={buttonVariants({ size: "lg" })}>
                {primaryLabel}
              </Link>
              <Link
                href="/pricing"
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                See pricing
              </Link>
            </div>
          </div>
        </section>

        <SignalField className="block h-28 w-full border-y border-rule md:h-44" />

        <section
          aria-label="Product illustration"
          className="px-4 py-12 md:px-8 md:py-20"
        >
          <ProductPreview />
        </section>

        <section id="features" className="scroll-mt-28 border-t border-rule">
          <h2 className="px-4 pt-14 pb-10 text-[clamp(36px,5vw,64px)] leading-none font-semibold tracking-[-0.045em] md:px-8 md:pt-20">
            What you get
          </h2>
          <div className="border-t border-rule">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="grid gap-x-12 gap-y-2 border-b border-border px-4 py-7 last:border-b-0 md:grid-cols-2 md:px-8"
              >
                <h3 className="text-[22px] leading-7 font-semibold tracking-[-0.025em]">
                  {feature.title}
                </h3>
                <p className="max-w-[60ch] text-[15px] leading-7 text-muted-foreground">
                  {feature.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="inverted px-4 py-16 md:px-8 md:py-24">
          <h2 className="max-w-[14ch] text-[clamp(40px,7vw,96px)] leading-[0.92] font-semibold tracking-[-0.05em]">
            Put it on your site today
          </h2>
          <div className="mt-10 flex flex-wrap items-end justify-between gap-8">
            <p className="max-w-[48ch] text-[17px] leading-7">
              The free plan covers{" "}
              {PLANS.free.aiMessagesPerMonth.toLocaleString("en-GB")} AI messages
              a month and {PLANS.free.seats} team seats. Installing takes one
              line of code.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href={primaryHref}
                className="inline-flex h-11 items-center bg-background px-5 text-sm font-medium text-foreground hover:bg-background/85 focus-visible:outline-background"
              >
                {primaryLabel}
              </Link>
              <Link
                href="/demo-host"
                className="inline-flex h-11 items-center border border-background/50 px-5 text-sm font-medium hover:border-background focus-visible:outline-background"
              >
                Try the demo
              </Link>
            </div>
          </div>
        </section>
      </main>
      <MarketingFooter />
      <LiveDemoWidget />
    </div>
  );
}
