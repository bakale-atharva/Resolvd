"use client";

import { PricingTable, useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import {
  ArrowLeft,
  Check,
  CreditCard,
  Loader2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";

function QuotaMeterCard({
  label,
  used,
  limit,
  subtitle,
}: {
  label: string;
  used: number;
  limit: number | null;
  subtitle: string;
}) {
  const isUnlimited = limit === null;
  const pct = isUnlimited
    ? 0
    : Math.min(100, Math.round((used / Math.max(limit, 1)) * 100));
  const isNearLimit = !isUnlimited && pct >= 80;
  const isAtLimit = !isUnlimited && used >= limit;

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <span className="tabular-nums text-xs font-semibold text-foreground">
          {used.toLocaleString("en-US")}{" "}
          <span className="font-normal text-muted-foreground">
            / {isUnlimited ? "Unlimited" : limit.toLocaleString("en-US")}
          </span>
        </span>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: isUnlimited ? "12%" : `${pct}%` }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            "h-full rounded-full",
            isAtLimit
              ? "bg-destructive"
              : isNearLimit
                ? "bg-amber-500"
                : "bg-primary",
          )}
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{subtitle}</span>
        {!isUnlimited && <span className="tabular-nums">{pct}% used</span>}
      </div>
    </div>
  );
}

const STATUS_BADGE_STYLES: Record<string, string> = {
  active: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  trialing: "bg-primary/12 text-primary",
  past_due: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  canceled: "bg-destructive/12 text-destructive",
};

export default function BillingPage() {
  const { isLoaded, orgRole } = useAuth();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    void Promise.resolve().then(() => setNow(Date.now()));
  }, []);
  const currentWorkspace = useQuery(api.workspaces.getCurrentWorkspace);
  const usage = useQuery(
    api.billing.getUsageAndPlan,
    currentWorkspace?.workspace && now !== null ? { now } : "skip",
  );

  if (!isLoaded || currentWorkspace === undefined) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span>Loading billing...</span>
        </div>
      </div>
    );
  }

  const effectiveRole = currentWorkspace?.role ?? orgRole;
  if (effectiveRole !== "org:admin") {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-foreground">
            Admin access required
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Billing, subscriptions, and plan upgrades are restricted to{" "}
            <span className="font-mono text-foreground">org:admin</span>{" "}
            members.
          </p>
          <div className="mt-6">
            <Link href="/dashboard">
              <Button variant="outline" size="sm" className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to overview
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Billing & Quotas
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Monitor monthly AI usage, team seats, and knowledge base capacity,
            or upgrade your organization plan.
          </p>
        </div>

        {usage && (
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5">
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold text-foreground">
              {usage.planName} Plan
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-medium capitalize",
                STATUS_BADGE_STYLES[usage.subscriptionStatus] ??
                  "bg-muted text-muted-foreground",
              )}
            >
              {usage.subscriptionStatus.replace("_", " ")}
            </span>
          </div>
        )}
      </div>

      {/* Animated Quota Progress Bars */}
      {usage === undefined ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-border bg-card"
            />
          ))}
        </div>
      ) : (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">
              Current period usage ({usage.period} UTC)
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Check
                  className={cn(
                    "h-3.5 w-3.5",
                    usage.features.removeBranding
                      ? "text-primary"
                      : "text-muted-foreground/40",
                  )}
                />
                Remove branding
              </span>
              <span className="inline-flex items-center gap-1">
                <Check
                  className={cn(
                    "h-3.5 w-3.5",
                    usage.features.customCss
                      ? "text-primary"
                      : "text-muted-foreground/40",
                  )}
                />
                Custom styling
              </span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <QuotaMeterCard
              label="AI Messages"
              used={usage.usage.aiMessages.used}
              limit={usage.usage.aiMessages.limit}
              subtitle="Monthly AI assistant replies"
            />
            <QuotaMeterCard
              label="Team Seats"
              used={usage.usage.seats.used}
              limit={usage.usage.seats.limit}
              subtitle="Synced organization members"
            />
            <QuotaMeterCard
              label="Knowledge Base Items"
              used={usage.usage.kbItems.used}
              limit={usage.usage.kbItems.limit}
              subtitle="Published & draft articles + documents"
            />
            <QuotaMeterCard
              label="Website Crawl Pages"
              used={usage.meters.crawlPagesIndexed}
              limit={usage.usage.crawlPagesPerJob.limit}
              subtitle={`Cap per crawl job (${usage.usage.crawlPagesPerJob.limit.toLocaleString("en-US")} pages/job)`}
            />
          </div>
        </section>
      )}

      {/* Clerk Organization Pricing Table & Checkout Drawer */}
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="mb-5 flex items-center gap-2.5">
          <CreditCard className="h-4 w-4 text-primary" />
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Plans & Checkout
            </h2>
            <p className="text-xs text-muted-foreground">
              Upgrade or manage your organization subscription via Clerk
              Billing.
            </p>
          </div>
        </div>

        <PricingTable for="organization" />
      </section>
    </div>
  );
}
