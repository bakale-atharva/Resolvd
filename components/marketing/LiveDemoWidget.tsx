"use client";

import { useQuery } from "convex/react";
import { useEffect } from "react";
import { api } from "@/convex/_generated/api";

declare global {
  interface Window {
    __resolvdWidgetMounted?: boolean;
  }
}

/**
 * Mounts the live Resolvd widget for the seeded `resolvd-demo` workspace in the
 * bottom-right corner of public marketing pages.
 */
export function LiveDemoWidget() {
  const demo = useQuery(api.seed.getDemoWorkspace);
  const workspaceId = demo?.workspaceId;

  useEffect(() => {
    if (!workspaceId || typeof document === "undefined") return;

    document.getElementById("resolvd-widget-root")?.remove();
    document.getElementById("resolvd-marketing-widget-script")?.remove();
    window.__resolvdWidgetMounted = false;

    const script = document.createElement("script");
    script.id = "resolvd-marketing-widget-script";
    script.src = "/widget.js";
    script.setAttribute("data-workspace-id", workspaceId);
    script.defer = true;
    document.body.appendChild(script);

    return () => {
      document.getElementById("resolvd-widget-root")?.remove();
      document.getElementById("resolvd-marketing-widget-script")?.remove();
      window.__resolvdWidgetMounted = false;
    };
  }, [workspaceId]);

  return null;
}
