"use client";

import { useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Loader2,
  Paintbrush,
  Radio,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";

type FrameworkTab = "html" | "nextjs" | "react";

const noopSubscribe = () => () => {};

function getSnippets(origin: string, workspaceId: string) {
  const base = origin || "https://your-resolvd-domain.com";

  return {
    html: `<script
  src="${base}/widget.js"
  data-workspace-id="${workspaceId}"
  defer
></script>`,
    nextjs: `import Script from "next/script";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
        <Script
          src="${base}/widget.js"
          data-workspace-id="${workspaceId}"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}`,
    react: `import { useEffect } from "react";

export function ResolvdWidget() {
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "${base}/widget.js";
    script.setAttribute("data-workspace-id", "${workspaceId}");
    script.defer = true;
    document.body.appendChild(script);

    return () => {
      script.remove();
      document.getElementById("resolvd-widget-root")?.remove();
    };
  }, []);

  return null;
}`,
  } as const;
}

const FRAMEWORK_META: Record<
  FrameworkTab,
  { label: string; filename: string; instructions: string }
> = {
  html: {
    label: "Plain HTML",
    filename: "index.html",
    instructions:
      "Paste this script tag right before the closing </body> tag on every page where the widget should appear.",
  },
  nextjs: {
    label: "Next.js",
    filename: "app/layout.tsx",
    instructions:
      "Add next/script to your root App Router layout so the widget loads after hydration without blocking rendering.",
  },
  react: {
    label: "React",
    filename: "src/components/ResolvdWidget.tsx",
    instructions:
      "Mount this component once near the root of your SPA. It cleans up the widget root automatically on unmount.",
  },
};

function formatPingTimestamp(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

export default function InstallPage() {
  const { isLoaded, orgRole } = useAuth();
  const currentWorkspace = useQuery(api.workspaces.getCurrentWorkspace);
  const effectiveRole = currentWorkspace?.role ?? orgRole;
  const isAdmin = effectiveRole === "org:admin";

  const installStatus = useQuery(
    api.widgetConfig.getWidgetInstallStatus,
    currentWorkspace?.workspace && isAdmin ? {} : "skip",
  );

  const origin = useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin,
    () => "",
  );

  const [activeTab, setActiveTab] = useState<FrameworkTab>("html");
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [verifyCheckedAt, setVerifyCheckedAt] = useState<number | null>(null);

  if (!isLoaded || currentWorkspace === undefined) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAdmin) {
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
            Only <span className="font-mono text-foreground">org:admin</span>{" "}
            members can view installation snippets and verify widget pings.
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

  if (!currentWorkspace?.workspace || installStatus === undefined) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const { workspaceId, workspaceName, lastPingAt, lastPingOrigin } =
    installStatus;
  const snippets = getSnippets(origin, workspaceId);
  const activeSnippet = snippets[activeTab];
  const meta = FRAMEWORK_META[activeTab];

  const hasPing = lastPingAt !== null;
  const pingedSinceCheck =
    verifyCheckedAt !== null &&
    lastPingAt !== null &&
    lastPingAt >= verifyCheckedAt - 5 * 60_000;

  async function handleCopySnippet() {
    try {
      await navigator.clipboard.writeText(activeSnippet);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  async function handleCopyWorkspaceId() {
    try {
      await navigator.clipboard.writeText(workspaceId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  function handleVerifyClick() {
    setVerifyCheckedAt(Date.now());
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Install Widget
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Embed Resolvd on{" "}
            <span className="font-medium text-foreground">{workspaceName}</span>{" "}
            in one step. Customizer changes apply automatically without
            re-pasting code.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/customizer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Paintbrush className="h-3.5 w-3.5" />
            Customize Widget
          </Link>
          <Link
            href={`/demo-host?workspaceId=${workspaceId}`}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "default", size: "sm" })}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Demo Host
          </Link>
        </div>
      </div>

      {/* Workspace ID bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Code2 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Workspace ID
            </p>
            <p className="font-mono text-sm text-foreground">{workspaceId}</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleCopyWorkspaceId}
          className="gap-1.5"
        >
          {copiedId ? (
            <>
              <Check className="h-3.5 w-3.5 text-primary" />
              Copied ID
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy ID
            </>
          )}
        </Button>
      </div>

      {/* Framework snippets */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
          <div
            role="tablist"
            aria-label="Framework installation snippets"
            className="flex items-center gap-1 rounded-lg bg-muted p-1"
          >
            {(Object.keys(FRAMEWORK_META) as FrameworkTab[]).map((tab) => {
              const active = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {FRAMEWORK_META[tab].label}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {meta.filename}
          </span>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-sm text-muted-foreground">{meta.instructions}</p>

          <div className="relative">
            <pre className="overflow-x-auto rounded-lg border border-border bg-muted/50 p-4 pr-24 font-mono text-xs leading-relaxed text-foreground">
              <code>{activeSnippet}</code>
            </pre>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopySnippet}
              className="absolute right-3 top-3 gap-1.5 bg-card"
            >
              {copiedSnippet ? (
                <>
                  <Check className="h-3.5 w-3.5 text-primary" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </Button>
          </div>
        </div>
      </section>

      {/* Verify Installation ping check */}
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold text-foreground">
                Verify Installation
              </h2>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  hasPing
                    ? "border-primary/20 bg-primary/10 text-primary"
                    : "border-border bg-muted text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    hasPing ? "bg-primary" : "bg-muted-foreground/60",
                  )}
                />
                {hasPing ? "Widget detected" : "Waiting for ping"}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              The embedded widget sends an automatic heartbeat when mounted on a
              page. Load your site or test on the Demo Host to confirm.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleVerifyClick}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Verify Installation
          </Button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-muted/30 px-4 py-3">
            <p className="text-xs font-medium text-muted-foreground">
              Last Ping Received
            </p>
            <p className="mt-1 text-sm font-medium tabular-nums text-foreground">
              {lastPingAt !== null
                ? formatPingTimestamp(lastPingAt)
                : "No pings recorded yet"}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/30 px-4 py-3">
            <p className="text-xs font-medium text-muted-foreground">
              Detected Host Origin
            </p>
            <p className="mt-1 truncate font-mono text-sm text-foreground">
              {lastPingOrigin ?? "—"}
            </p>
          </div>
        </div>

        {verifyCheckedAt !== null && (
          <div
            className={cn(
              "mt-4 flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm",
              pingedSinceCheck
                ? "border-primary/25 bg-primary/5 text-foreground"
                : "border-border bg-muted/40 text-muted-foreground",
            )}
          >
            {pingedSinceCheck ? (
              <>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                <span>
                  Installation verified — active widget ping received
                  {lastPingOrigin ? (
                    <>
                      {" "}
                      from{" "}
                      <span className="font-mono text-xs text-foreground">
                        {lastPingOrigin}
                      </span>
                    </>
                  ) : null}
                  .
                </span>
              </>
            ) : (
              <>
                <Radio className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>
                  Listening in real time for a widget ping. Open your site or{" "}
                  <Link
                    href={`/demo-host?workspaceId=${workspaceId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-primary hover:underline"
                  >
                    launch the Demo Host
                  </Link>{" "}
                  to trigger one immediately.
                </span>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
