import Link from "next/link";
import { ResolvdLogo } from "@/components/brand/ResolvdLogo";

const LINKS = [
  { label: "Overview", href: "/" },
  { label: "Pricing", href: "/pricing" },
  { label: "Demo", href: "/demo-host" },
  { label: "Dashboard", href: "/dashboard" },
];

export function MarketingFooter() {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5 border-t border-rule px-4 py-8 pb-24 md:px-8 md:pb-8">
      <ResolvdLogo />
      <nav
        aria-label="Footer"
        className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground md:mr-20"
      >
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="hover:text-foreground">
            {link.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
