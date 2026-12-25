"use client";

import { useConvexAuth, useQuery } from "convex/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CodeBlock } from "@/components/datamatics/CodeBlock";
import { PageHeader, SettingsSection } from "@/components/datamatics/PageHeader";
import { INPUT } from "@/components/datamatics/styles";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { Button, buttonVariants } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";

declare global {
  interface Window {
    __resolvdWidgetMounted?: boolean;
  }
}

export default function DemoHostPage() {
  // This page is public: only signed-in visitors have a workspace to look up.
  const { isAuthenticated, isLoading } = useConvexAuth();
  const currentWorkspace = useQuery(
    api.workspaces.getCurrentWorkspace,
    isAuthenticated ? {} : "skip",
  );
  const demoWorkspace = useQuery(
    api.seed.getDemoWorkspace,
    isLoading || isAuthenticated ? "skip" : {},
  );
  const [workspaceIdInput, setWorkspaceIdInput] = useState<string | null>(null);
  const [mountedOverride, setMountedOverride] = useState<string | null>(null);

  const urlWorkspaceId =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("workspaceId")?.trim() ||
        null
      : null;

  const mountedWorkspaceId =
    mountedOverride ??
    urlWorkspaceId ??
    currentWorkspace?.workspace?._id ??
    demoWorkspace?.workspaceId ??
    null;

  const inputValue = workspaceIdInput ?? mountedWorkspaceId ?? "";

  useEffect(() => {
    if (!mountedWorkspaceId || typeof document === "undefined") return;

    const existingRoot = document.getElementById("resolvd-widget-root");
    if (existingRoot) {
      existingRoot.remove();
    }
    const existingScript = document.getElementById("resolvd-demo-script");
    if (existingScript) {
      existingScript.remove();
    }
    window.__resolvdWidgetMounted = false;

    const script = document.createElement("script");
    script.id = "resolvd-demo-script";
    script.src = "/widget.js";
    script.setAttribute("data-workspace-id", mountedWorkspaceId);
    document.body.appendChild(script);

    return () => {
      document.getElementById("resolvd-widget-root")?.remove();
      document.getElementById("resolvd-demo-script")?.remove();
      window.__resolvdWidgetMounted = false;
    };
  }, [mountedWorkspaceId]);

  const snippet = `<script src="/widget.js" data-workspace-id="${mountedWorkspaceId ?? "YOUR_WORKSPACE_ID"}" defer></script>`;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <MarketingNav />
      <main className="@container/main">
        <PageHeader
          title="Demo page"
          description="This stands in for a customer's website. Load a workspace's chat, then open it from the corner to try answers, contact details and help articles."
        />
        <SettingsSection
          title="Load a chat"
          description="You'll find the workspace ID on the Install page of your dashboard."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = inputValue.trim();
              if (trimmed) setMountedOverride(trimmed);
            }}
            className="space-y-2"
          >
            <label htmlFor="demo-workspace-id" className="signal-label block">
              Workspace ID
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="demo-workspace-id"
                type="text"
                value={inputValue}
                onChange={(e) => setWorkspaceIdInput(e.target.value)}
                className={`${INPUT} data max-w-md`}
              />
              <Button type="submit">Load chat</Button>
              {mountedWorkspaceId && (
                <Link
                  href={`/embed/${mountedWorkspaceId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: "outline" })}
                >
                  Open chat on its own
                </Link>
              )}
            </div>
          </form>
        </SettingsSection>
        <SettingsSection
          title="The code"
          description="One line, before the closing body tag."
        >
          <CodeBlock code={snippet} label="HTML" />
        </SettingsSection>
      </main>
    </div>
  );
}
