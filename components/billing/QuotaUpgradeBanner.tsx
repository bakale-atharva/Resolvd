"use client";

import { ArrowUpRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface QuotaUpgradeBannerProps {
  title: string;
  description: string;
  variant?: "warning" | "limit";
  className?: string;
}

export function QuotaUpgradeBanner({
  title,
  description,
  variant = "warning",
  className,
}: QuotaUpgradeBannerProps) {
  const isLimit = variant === "limit";

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3",
        isLimit
          ? "border-destructive/30 bg-destructive/8 text-foreground"
          : "border-primary/25 bg-primary/6 text-foreground",
        className,
      )}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <div
          className={cn(
            "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
            isLimit
              ? "bg-destructive/15 text-destructive"
              : "bg-primary/15 text-primary",
          )}
        >
          <Sparkles className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground">{title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>
      </div>

      <Link href="/dashboard/billing">
        <Button
          type="button"
          size="sm"
          variant={isLimit ? "default" : "outline"}
          className="h-8 gap-1 text-xs"
        >
          Upgrade plan
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Button>
      </Link>
    </div>
  );
}
