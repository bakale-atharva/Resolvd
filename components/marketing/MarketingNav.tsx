"use client";

import { useAuth } from "@clerk/nextjs";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ResolvdLogo } from "@/components/brand/ResolvdLogo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useIsHydrated } from "./useIsHydrated";

const NAV_LINKS = [
  { label: "Features", href: "/#features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Demo Host", href: "/demo-host" },
];

export function MarketingNav() {
  const pathname = usePathname();
  const hydrated = useIsHydrated();
  const { isSignedIn, isLoaded } = useAuth();
  const showSignedIn = hydrated && isLoaded && isSignedIn;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-8">
          <Link href="/" aria-label="Resolvd home">
            <ResolvdLogo />
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 md:flex"
          >
            {NAV_LINKS.map((item) => {
              const active =
                item.href === "/pricing"
                  ? pathname === "/pricing"
                  : item.href === "/demo-host"
                    ? pathname === "/demo-host"
                    : false;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "text-sm font-medium transition-colors",
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {showSignedIn ? (
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              Open Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link
                href="/sign-in"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Sign in
              </Link>
              <Link
                href="/sign-up"
                className={buttonVariants({ variant: "default", size: "sm" })}
              >
                Start free
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile secondary nav bar so public routes stay 1-tap reachable */}
      <nav
        aria-label="Mobile primary"
        className="flex items-center gap-5 border-t border-border px-6 py-2.5 md:hidden"
      >
        {NAV_LINKS.map((item) => {
          const active =
            item.href === "/pricing"
              ? pathname === "/pricing"
              : item.href === "/demo-host"
                ? pathname === "/demo-host"
                : false;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm",
                active
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
