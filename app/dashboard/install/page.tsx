"use client";

import { useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { AdminRequired } from "@/components/dashboard/AdminRequired";
import { CodeBlock } from "@/components/datamatics/CodeBlock";
import { PageHeader, SettingsSection } from "@/components/datamatics/PageHeader";
import { PageSkeleton } from "@/components/datamatics/Skeleton";
import { StageGauge } from "@/components/datamatics/StageGauge";
import { HELP_TEXT } from "@/components/datamatics/styles";
import { Tabs } from "@/components/datamatics/Tabs";
import { Button, buttonVariants } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";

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
      "Paste this before the closing </body> tag on every page that should show the widget.",
  },
  nextjs: {
    label: "Next.js",
    filename: "app/layout.tsx",
    instructions:
      "Add this to your root layout. The widget loads after the page does.",
  },
  react: {
    label: "React",
    filename: "src/components/ResolvdWidget.tsx",
    instructions:
      "Render this component once, near the root of your app.",
  },
};

function formatPingTimestamp(timestamp: number): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

export default function InstallPage() {
  const { isLoaded, orgRole } = useAuth();
  const currentWorkspace = useQuery(api.workspaces.getCurrentWorkspace);
  const isAdmin = (currentWorkspace?.role ?? orgRole) === "org:admin";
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
  const [verifyCheckedAt, setVerifyCheckedAt] = useState<number | null>(null);

  if (!isLoaded || currentWorkspace === undefined) return <PageSkeleton />;

  if (!isAdmin) {
    return (
      <AdminRequired>
        Ask an admin for the code that adds the chat widget to your site.
      </AdminRequired>
    );
  }

  if (!currentWorkspace?.workspace || installStatus === undefined) {
    return <PageSkeleton />;
  }

  const { workspaceId, workspaceName, lastPingAt, lastPingOrigin } =
    installStatus;
  const meta = FRAMEWORK_META[activeTab];
  const pingedSinceCheck =
    verifyCheckedAt !== null &&
    lastPingAt !== null &&
    lastPingAt >= verifyCheckedAt - 5 * 60_000;
  const demoHref = `/demo-host?workspaceId=${workspaceId}`;

  return (
    <>
      <PageHeader
        title="Install widget"
        description={`Add ${workspaceName}'s chat to your site once. Later changes in the customizer appear without new code.`}
        actions={
          <Link
            href={demoHref}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline" })}
          >
            Open demo page
          </Link>
        }
      />

      <SettingsSection title="Add the code" description={meta.instructions}>
        <Tabs
          label="Framework"
          value={activeTab}
          onChange={setActiveTab}
          className="mb-5"
          options={(Object.keys(FRAMEWORK_META) as FrameworkTab[]).map(
            (tab) => ({ value: tab, label: FRAMEWORK_META[tab].label }),
          )}
        />
        <CodeBlock
          key={activeTab}
          code={getSnippets(origin, workspaceId)[activeTab]}
          label={meta.filename}
        />
      </SettingsSection>

      <SettingsSection
        title="Check it works"
        description="The widget reports in whenever a page with it loads."
      >
        <dl className="border-t border-rule">
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-border py-2">
            <dt className="text-sm">Status</dt>
            <dd className="inline-flex items-center gap-2 text-sm">
              <StageGauge
                stage={lastPingAt !== null ? "completed" : "unstarted"}
              />
              {lastPingAt !== null ? "Widget found" : "Not seen yet"}
            </dd>
          </div>
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-border py-2">
            <dt className="text-sm">Last seen</dt>
            <dd className="data text-[12px]">
              {lastPingAt !== null ? formatPingTimestamp(lastPingAt) : "Never"}
            </dd>
          </div>
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-border py-2">
            <dt className="text-sm">Site</dt>
            <dd className="data text-[12px] break-all">
              {lastPingOrigin ?? "None"}
            </dd>
          </div>
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <Button type="button" onClick={() => setVerifyCheckedAt(Date.now())}>
            Check now
          </Button>
          <p role="status" className={HELP_TEXT}>
            {verifyCheckedAt !== null &&
              (pingedSinceCheck
                ? "The widget is installed and reporting in."
                : "Waiting for the widget. Open your site in another tab.")}
          </p>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Workspace ID"
        description="The code above already includes it."
      >
        <CodeBlock code={workspaceId} label="ID" />
      </SettingsSection>
    </>
  );
}
