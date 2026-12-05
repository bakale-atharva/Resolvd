import Link from "next/link";
import { ResolvdLogo } from "@/components/brand/ResolvdLogo";

export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <ResolvdLogo />
          <p className="text-xs text-muted-foreground">
            Multi-tenant AI customer support built on Convex &amp; Clerk
            Organizations.
          </p>
        </div>

        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground"
        >
          <Link href="/" className="hover:text-foreground">
            Overview
          </Link>
          <Link href="/pricing" className="hover:text-foreground">
            Pricing
          </Link>
          <Link href="/demo-host" className="hover:text-foreground">
            Demo Host
          </Link>
          <Link href="/dashboard" className="hover:text-foreground">
            Dashboard
          </Link>
        </nav>
      </div>
    </footer>
  );
}
