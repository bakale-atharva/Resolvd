"use client";

import {
  OrganizationSwitcher,
  UserButton,
  useAuth,
  useUser,
} from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import { Menu, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ResolvdLogo } from "@/components/brand/ResolvdLogo";
import { Overlay } from "@/components/datamatics/Overlay";
import { PageSkeleton } from "@/components/datamatics/Skeleton";
import { ThemeToggle } from "@/components/datamatics/ThemeToggle";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { CommandMenu } from "./CommandMenu";
import { ADMIN_NAV, WORKSPACE_NAV, type NavItem } from "./nav";

const KBD = "data text-[11px] opacity-60 pointer-coarse:hidden";

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const { orgRole } = useAuth();
  const { user } = useUser();
  // Queries sent before Convex has the sign-in are refused and break the page.
  const { isAuthenticated } = useConvexAuth();
  const currentWorkspace = useQuery(
    api.workspaces.getCurrentWorkspace,
    isAuthenticated ? {} : "skip",
  );

  const effectiveRole =
    currentWorkspace?.role ??
    (orgRole === "org:admin" ? "org:admin" : orgRole ? "org:member" : null);
  const isAdmin = effectiveRole === "org:admin";
  const groups = [
    { heading: "Workspace", items: WORKSPACE_NAV },
    ...(isAdmin ? [{ heading: "Administration", items: ADMIN_NAV }] : []),
  ];

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || event.altKey || event.shiftKey)
        return;
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setMobileOpen(false);
      setCommandOpen((open) => !open);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  function openCommands() {
    setMobileOpen(false);
    setCommandOpen(true);
  }

  function renderNavLink(item: NavItem) {
    const isActive =
      item.href === "/dashboard"
        ? pathname === "/dashboard"
        : pathname.startsWith(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={isActive ? "page" : undefined}
        onClick={() => setMobileOpen(false)}
        className={cn(
          "flex h-9 items-center gap-2.5 px-2.5 text-[13.5px] md:h-8",
          isActive
            ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground"
            : "hover:bg-sidebar-accent",
        )}
      >
        <item.icon
          aria-hidden
          className={cn("size-4 shrink-0", !isActive && "text-muted-foreground")}
        />
        {item.label}
      </Link>
    );
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="space-y-4 px-3 pt-4 pb-3">
        <Link href="/dashboard" className="flex w-fit px-1">
          <ResolvdLogo />
        </Link>
        <button
          type="button"
          onClick={openCommands}
          className="flex h-8 w-full items-center gap-2 border border-sidebar-border px-2.5 text-[13px] text-muted-foreground transition-colors hover:border-input"
        >
          <Search className="size-3.5" aria-hidden />
          Go to
          <kbd className={cn(KBD, "ml-auto")}>Ctrl K</kbd>
        </button>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((group) => (
          <div key={group.heading} className="space-y-px pt-4">
            <div className="signal-label px-2.5 pb-2.5">{group.heading}</div>
            {group.items.map(renderNavLink)}
          </div>
        ))}
      </nav>

      <div className="flex min-h-14 items-center gap-3 border-t border-sidebar-border px-4 py-3">
        <UserButton />
        {user && (
          <div className="min-w-0">
            <div className="truncate text-[13px] leading-5 font-medium">
              {user.fullName ?? user.username ?? "Your account"}
            </div>
            <div className="data truncate text-[11px] leading-4 text-muted-foreground">
              {user.primaryEmailAddress?.emailAddress}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh bg-background text-foreground">
      <aside className="hidden w-60 shrink-0 border-r border-sidebar-border md:block">
        {sidebar}
      </aside>
      <Overlay
        open={mobileOpen}
        onOpenChange={setMobileOpen}
        title="Navigation"
        hideHeader
        frame="left"
      >
        {sidebar}
      </Overlay>
      <CommandMenu
        open={commandOpen}
        onOpenChange={setCommandOpen}
        groups={groups}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="@container/top shrink-0 border-b border-rule">
          <div className="flex h-12 items-center justify-between gap-3 px-3 @3xl/top:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="-ml-1 grid size-9 shrink-0 place-items-center md:hidden"
                aria-label="Open navigation"
              >
                <Menu className="size-4" aria-hidden />
              </button>
              <span className="signal-label hidden @xl/top:inline">
                Workspace
              </span>
              <span
                aria-hidden
                className="data hidden text-sm text-faint @xl/top:inline"
              >
                /
              </span>
              <OrganizationSwitcher
                hidePersonal
                afterSelectOrganizationUrl="/dashboard"
                afterCreateOrganizationUrl="/dashboard"
                appearance={{
                  elements: {
                    rootBox: "flex min-w-0 items-center",
                    organizationSwitcherTrigger:
                      "px-2 py-1.5 text-[13.5px] font-medium text-foreground hover:bg-muted",
                  },
                }}
              />
              {currentWorkspace?.workspace && (
                <span className="data hidden text-[11px] tracking-[0.14em] text-muted-foreground uppercase @3xl/top:inline">
                  {currentWorkspace.workspace.planTier} plan
                  {effectiveRole && (isAdmin ? " · Admin" : " · Member")}
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <ThemeToggle />
              <button
                type="button"
                onClick={openCommands}
                className="hidden h-8 items-center gap-3 border border-rule px-3 text-[13px] transition-colors hover:border-foreground @xl/top:flex"
              >
                Commands
                <kbd className={KBD}>Ctrl K</kbd>
              </button>
            </div>
          </div>
        </div>
        <main className="@container/main min-h-0 flex-1 overflow-y-auto">
          {isAuthenticated ? children : <PageSkeleton />}
        </main>
      </div>
    </div>
  );
}
