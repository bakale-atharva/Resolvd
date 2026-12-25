import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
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
        "flex flex-wrap items-center justify-between gap-4 border px-4 py-3",
        isLimit ? "border-destructive" : "border-foreground",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">
          {description}
        </p>
      </div>
      <Link
        href="/dashboard/billing"
        className={buttonVariants({
          size: "sm",
          variant: isLimit ? "default" : "outline",
        })}
      >
        See plans in Billing
      </Link>
    </div>
  );
}
