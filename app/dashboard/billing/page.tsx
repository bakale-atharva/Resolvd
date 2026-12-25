"use client";

import { PricingTable, useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { AdminRequired } from "@/components/dashboard/AdminRequired";
import { PageHeader } from "@/components/datamatics/PageHeader";
import { PageSkeleton, SkeletonRows } from "@/components/datamatics/Skeleton";
import { GUTTER, TABLE_ROW } from "@/components/datamatics/styles";
import { TickBar } from "@/components/datamatics/TickBar";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";

const COLUMNS =
  "grid grid-cols-1 gap-2 py-3 @3xl/main:grid-cols-[minmax(0,260px)_minmax(0,1fr)_150px] @3xl/main:gap-6";

function QuotaRow({
  label,
  detail,
  used,
  limit,
}: {
  label: string;
  detail: string;
  used: number;
  limit: number | null;
}) {
  return (
    <div role="listitem" className={cn(TABLE_ROW, COLUMNS)}>
      <div>
        <div className="text-sm">{label}</div>
        <div className="text-[13px] leading-5 text-muted-foreground">
          {detail}
        </div>
      </div>
      {limit === null ? (
        <span aria-hidden className="hidden @3xl/main:block" />
      ) : (
        <TickBar label={label} value={used} max={limit} />
      )}
      <span className="data text-[12px] @3xl/main:text-right">
        {used.toLocaleString("en-GB")} /{" "}
        {limit === null ? "no limit" : limit.toLocaleString("en-GB")}
      </span>
    </div>
  );
}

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

  if (!isLoaded || currentWorkspace === undefined) return <PageSkeleton />;

  if ((currentWorkspace?.role ?? orgRole) !== "org:admin") {
    return (
      <AdminRequired>
        Ask an admin to change the plan or see what the workspace has used.
      </AdminRequired>
    );
  }

  return (
    <>
      <PageHeader
        title="Billing"
        blockKey={usage?.planName.toUpperCase()}
        meta={
          usage && (
            <>
              {usage.subscriptionStatus.replace("_", " ")}
              <br />
              {usage.period} UTC
            </>
          )
        }
      />

      <section>
        <h2 className={cn("signal-label pt-6 pb-3", GUTTER)}>Usage</h2>
        {usage === undefined ? (
          <SkeletonRows
            rows={4}
            className={cn(COLUMNS, "min-h-16")}
            columns={["w-32", "w-full", "w-20"]}
          />
        ) : (
          <div role="list" className="border-t border-rule">
            <QuotaRow
              label="AI messages"
              detail="Replies this month"
              used={usage.usage.aiMessages.used}
              limit={usage.usage.aiMessages.limit}
            />
            <QuotaRow
              label="Team seats"
              detail="Members of the workspace"
              used={usage.usage.seats.used}
              limit={usage.usage.seats.limit}
            />
            <QuotaRow
              label="Knowledge base items"
              detail="Articles and documents"
              used={usage.usage.kbItems.used}
              limit={usage.usage.kbItems.limit}
            />
            <div role="listitem" className={cn(TABLE_ROW, COLUMNS)}>
              <div>
                <div className="text-sm">Website pages</div>
                <div className="text-[13px] leading-5 text-muted-foreground">
                  Crawled this month
                </div>
              </div>
              <span aria-hidden className="hidden @3xl/main:block" />
              <span className="data text-[12px] @3xl/main:text-right">
                {usage.meters.crawlPagesIndexed.toLocaleString("en-GB")},{" "}
                {usage.usage.crawlPagesPerJob.limit.toLocaleString("en-GB")} per
                crawl
              </span>
            </div>
            {(
              [
                ["Remove Resolvd branding", usage.features.removeBranding],
                ["Custom styling", usage.features.customCss],
              ] as const
            ).map(([label, included]) => (
              <div
                key={label}
                role="listitem"
                className={cn(TABLE_ROW, COLUMNS)}
              >
                <span className="text-sm">{label}</span>
                <span aria-hidden className="hidden @3xl/main:block" />
                <span className="text-[13px] text-muted-foreground @3xl/main:text-right">
                  {included ? "Included" : "Not on this plan"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={cn("py-8", GUTTER)}>
        <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          Plans
        </h2>
        <div className="mt-5">
          <PricingTable for="organization" />
        </div>
      </section>
    </>
  );
}
