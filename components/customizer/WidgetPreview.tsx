"use client";

import { MessageCircle, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { WidgetDraft } from "./types";

type PreviewTab = "home" | "chat" | "help";

const PANEL_WIDTH = 380;
const PANEL_HEIGHT = 600;
const LAUNCHER_SIZE = 54;

/**
 * Mock host page that mirrors `public/widget.js` placement (launcher, panel,
 * proactive bubble) and drives an isolated `/embed/[id]?preview=1` iframe with
 * the unsaved draft over same-origin postMessage.
 */
export function WidgetPreview({
  workspaceId,
  draft,
  logoUrl,
}: {
  workspaceId: string;
  draft: WidgetDraft;
  logoUrl: string | null;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<PreviewTab>("home");
  const [ready, setReady] = useState(false);

  const postToFrame = useCallback((message: unknown) => {
    iframeRef.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      const type = (event.data as { type?: string })?.type;
      if (type === "resolvd:preview-ready") setReady(true);
      if (type === "resolvd:close") setOpen(false);
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    postToFrame({ type: "resolvd:preview-config", config: { ...draft, logoUrl } });
  }, [ready, draft, logoUrl, postToFrame]);

  useEffect(() => {
    if (ready) postToFrame({ type: "resolvd:preview-tab", tab });
  }, [ready, tab, postToFrame]);

  const isLeft = draft.position === "bottom-left";
  const bottom = Math.max(8, draft.marginBottom);
  const side = Math.max(8, draft.marginSide);
  const horizontal = isLeft ? { left: side } : { right: side };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/20" />
        </div>
        <div
          role="tablist"
          aria-label="Preview view"
          className="flex rounded-md border border-border bg-muted/50 p-0.5"
        >
          {(["home", "chat", "help"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => {
                setTab(t);
                setOpen(true);
              }}
              className={`rounded-[5px] px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                tab === t
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Mock customer website */}
      <div className="relative min-h-[720px] flex-1 overflow-hidden bg-[repeating-linear-gradient(0deg,transparent,transparent_23px,color-mix(in_oklch,var(--border),transparent_40%)_24px)] bg-background">
        <div className="space-y-3 p-8 opacity-60" aria-hidden>
          <div className="h-5 w-40 rounded bg-muted-foreground/15" />
          <div className="h-3 w-72 rounded bg-muted-foreground/10" />
          <div className="h-3 w-64 rounded bg-muted-foreground/10" />
          <div className="mt-6 grid max-w-md grid-cols-2 gap-3">
            <div className="h-24 rounded-lg bg-muted-foreground/10" />
            <div className="h-24 rounded-lg bg-muted-foreground/10" />
          </div>
        </div>

        {/* Proactive bubble (only while the panel is closed, like widget.js) */}
        {!open && draft.proactiveEnabled && draft.proactiveMessage.trim() && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="absolute max-w-[270px] rounded-xl border border-black/10 bg-white px-3 py-2.5 text-left text-[13px] leading-snug text-gray-900 shadow-[0_10px_28px_rgba(0,0,0,0.12)]"
            style={{ bottom: bottom + LAUNCHER_SIZE + 14, ...horizontal }}
          >
            {draft.proactiveMessage}
          </button>
        )}

        <div
          className="absolute overflow-hidden border border-black/8 bg-white shadow-[0_18px_48px_rgba(0,0,0,0.16)] transition-[opacity,transform] duration-200"
          style={{
            width: PANEL_WIDTH,
            maxWidth: "calc(100% - 24px)",
            height: PANEL_HEIGHT,
            maxHeight: `calc(100% - ${bottom + LAUNCHER_SIZE + 26}px)`,
            bottom: bottom + LAUNCHER_SIZE + 14,
            borderRadius: draft.borderRadius,
            opacity: open ? 1 : 0,
            transform: open ? "translateY(0) scale(1)" : "translateY(12px) scale(0.98)",
            pointerEvents: open ? "auto" : "none",
            ...horizontal,
          }}
        >
          <iframe
            ref={iframeRef}
            title="Widget preview"
            src={`/embed/${workspaceId}?preview=1`}
            className="block h-full w-full border-0"
          />
        </div>

        <button
          type="button"
          aria-label={open ? "Close widget preview" : "Open widget preview"}
          onClick={() => setOpen((o) => !o)}
          className="absolute flex items-center justify-center rounded-full text-white shadow-[0_8px_24px_rgba(0,0,0,0.18)] transition-transform hover:scale-105"
          style={{
            width: LAUNCHER_SIZE,
            height: LAUNCHER_SIZE,
            bottom,
            backgroundColor: draft.primaryColor,
            ...horizontal,
          }}
        >
          {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        </button>
      </div>
    </div>
  );
}
