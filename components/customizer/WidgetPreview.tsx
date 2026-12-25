"use client";

import { MessageSquare, X } from "lucide-react";
import { Segmented } from "@/components/datamatics/Segmented";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScanLines } from "@/components/datamatics/SignalBand";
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
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-rule px-3">
        <span className="signal-label">Preview</span>
        <Segmented
          label="Preview view"
          name="widget-preview-view"
          value={tab}
          onChange={(next) => {
            setTab(next);
            setOpen(true);
          }}
          options={[
            { value: "home", label: "Home" },
            { value: "chat", label: "Chat" },
            { value: "help", label: "Help" },
          ]}
        />
      </div>

      {/* Stand-in for the customer's website */}
      <div className="relative min-h-[720px] flex-1 overflow-hidden @5xl/main:min-h-0">
        <ScanLines className="absolute inset-0 opacity-60" />

        {/* Proactive bubble (only while the panel is closed, like widget.js) */}
        {!open && draft.proactiveEnabled && draft.proactiveMessage.trim() && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="absolute max-w-[270px] border border-[#8c8c8c] bg-white px-3 py-2.5 text-left text-[13px] leading-snug text-black"
            style={{ bottom: bottom + LAUNCHER_SIZE + 14, ...horizontal }}
          >
            {draft.proactiveMessage}
          </button>
        )}

        <div
          className="absolute overflow-hidden border border-[#8c8c8c] bg-white transition-[opacity,transform] duration-200"
          style={{
            width: PANEL_WIDTH,
            maxWidth: "calc(100% - 24px)",
            height: PANEL_HEIGHT,
            maxHeight: `calc(100% - ${bottom + LAUNCHER_SIZE + 26}px)`,
            bottom: bottom + LAUNCHER_SIZE + 14,
            borderRadius: draft.borderRadius,
            opacity: open ? 1 : 0,
            transform: open ? "translateY(0)" : "translateY(8px)",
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
          className="absolute flex items-center justify-center border border-[#8c8c8c] text-white"
          style={{
            width: LAUNCHER_SIZE,
            height: LAUNCHER_SIZE,
            bottom,
            backgroundColor: draft.primaryColor,
            ...horizontal,
          }}
        >
          {open ? <X className="size-6" strokeWidth={1.5} aria-hidden /> : <MessageSquare className="size-6" strokeWidth={1.5} aria-hidden />}
        </button>
      </div>
    </div>
  );
}
