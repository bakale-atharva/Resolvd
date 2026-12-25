"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ResolvdLogo } from "@/components/brand/ResolvdLogo";
import { ThemeToggle } from "@/components/datamatics/ThemeToggle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useIsHydrated } from "./useIsHydrated";

const NAV_LINKS = [
  { label: "Features", href: "/#features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Demo", href: "/demo-host" },
];

function NavLinks({ className }: { className: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary" className={cn("items-stretch gap-6", className)}>
      {NAV_LINKS.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px flex items-center border-b text-sm transition-colors",
              active
                ? "border-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function MarketingNav() {
  const hydrated = useIsHydrated();
  const { isSignedIn, isLoaded } = useAuth();
  const showSignedIn = hydrated && isLoaded && isSignedIn;

  return (
    <header className="sticky top-0 z-40 bg-background">
      <div className="flex h-14 items-stretch justify-between gap-4 border-b border-rule px-4 md:px-8">
        <div className="flex items-stretch gap-10">
          <Link href="/" aria-label="Resolvd home" className="flex items-center">
            <ResolvdLogo />
          </Link>
          <NavLinks className="hidden md:flex" />
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          {showSignedIn ? (
            <Link href="/dashboard" className={buttonVariants({ size: "sm" })}>
              Open dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/sign-in"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Sign in
              </Link>
              <Link href="/sign-up" className={buttonVariants({ size: "sm" })}>
                Start free
              </Link>
            </>
          )}
        </div>
      </div>
      <NavLinks className="flex h-11 border-b border-rule px-4 md:hidden" />
    </header>
  );
}
