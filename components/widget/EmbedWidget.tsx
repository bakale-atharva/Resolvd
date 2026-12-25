"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { ResolvdLogoMark } from "@/components/brand/ResolvdLogo";
import { Skeleton } from "@/components/datamatics/Skeleton";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { WidgetChatView } from "./WidgetChatView";
import { WidgetHelpView } from "./WidgetHelpView";
import { WidgetHomeView } from "./WidgetHomeView";

type WidgetTab = "home" | "chat" | "help";
type PublicWidgetConfig = NonNullable<
  FunctionReturnType<typeof api.widget.getPublicWidgetConfig>
>;

function getOrCreateVisitorSessionId(workspaceId: string): string {
  if (typeof window === "undefined") return "";
  const key = `resolvd_visitor_${workspaceId}`;
  try {
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const generated =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `vis_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(key, generated);
    return generated;
  } catch {
    return `vis_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

/**
 * Preview mode (`?preview=1`) is used by the dashboard customizer: the widget
 * renders unsaved draft settings posted from the parent dashboard and never
 * creates a visitor session, so previews don't pollute the inbox.
 */
function isPreviewMode(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("preview") === "1";
}

const noopSubscribe = () => () => {};
function getIsEmbeddedSnapshot(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

const TABS = [
  { id: "home", label: "Home" },
  { id: "chat", label: "Chat" },
  { id: "help", label: "Help" },
] as const;

/**
 * Points the design tokens at the workspace's own colours. Greys are steps
 * between its text and background, so any pair of colours stays consistent.
 */
function widgetTokens(config: PublicWidgetConfig): CSSProperties {
  const grey = (percent: number) =>
    `color-mix(in srgb, ${config.textColor} ${percent}%, ${config.backgroundColor})`;
  return {
    "--background": config.backgroundColor,
    "--foreground": config.textColor,
    "--popover": config.backgroundColor,
    "--primary": config.primaryColor,
    "--primary-foreground": "#ffffff",
    "--muted-foreground": grey(68),
    "--muted": grey(6),
    "--tile": grey(4),
    "--border": grey(12),
    "--rule": grey(22),
    "--input": grey(46),
    "--ring": config.textColor,
  } as CSSProperties;
}

export function EmbedWidget({ workspaceId }: { workspaceId: Id<"workspaces"> }) {
  const [activeTab, setActiveTab] = useState<WidgetTab>("home");
  const [selectedArticleSlug, setSelectedArticleSlug] = useState<string | null>(
    null,
  );
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [visitorSessionId] = useState(() =>
    getOrCreateVisitorSessionId(workspaceId),
  );
  const isEmbedded = useSyncExternalStore(
    noopSubscribe,
    getIsEmbeddedSnapshot,
    () => false,
  );

  const [sessionState, setSessionState] = useState<{
    conversationId: Id<"conversations">;
    threadId: string;
    mode: "ai" | "human";
    hasLeadInfo: boolean;
  } | null>(null);

  const isPreview = useSyncExternalStore(noopSubscribe, isPreviewMode, () => false);
  const [previewOverride, setPreviewOverride] =
    useState<Partial<PublicWidgetConfig> | null>(null);

  const savedConfig = useQuery(api.widget.getPublicWidgetConfig, { workspaceId });
  const config = useMemo(
    () =>
      savedConfig && isPreview && previewOverride
        ? { ...savedConfig, ...previewOverride }
        : savedConfig,
    [savedConfig, isPreview, previewOverride],
  );

  useEffect(() => {
    if (!isPreview) return;
    function handleMessage(event: MessageEvent) {
      // Only the same-origin dashboard may drive the preview.
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; config?: unknown };
      if (data?.type === "resolvd:preview-config" && data.config) {
        setPreviewOverride(data.config as Partial<PublicWidgetConfig>);
      } else if (data?.type === "resolvd:preview-tab") {
        const tab = (data as { tab?: WidgetTab }).tab;
        if (tab === "home" || tab === "chat" || tab === "help") setActiveTab(tab);
      }
    }
    window.addEventListener("message", handleMessage);
    window.parent?.postMessage(
      { type: "resolvd:preview-ready" },
      window.location.origin,
    );
    return () => window.removeEventListener("message", handleMessage);
  }, [isPreview]);
  const articles = useQuery(
    api.widget.searchPublicArticles,
    config ? { workspaceId } : "skip",
  );
  const liveStatus = useQuery(
    api.widget.getWidgetConversationStatus,
    sessionState
      ? {
          workspaceId,
          conversationId: sessionState.conversationId,
          visitorSessionId,
        }
      : "skip",
  );
  const startOrResume = useMutation(api.widget.startOrResumeVisitorSession);
  const recordWidgetPing = useMutation(api.widget.recordWidgetPing);
  const pingSentRef = useRef(false);

  useEffect(() => {
    if (
      !config ||
      !isEmbedded ||
      isPreview ||
      pingSentRef.current ||
      typeof window === "undefined"
    ) {
      return;
    }
    pingSentRef.current = true;
    const hostParam = new URLSearchParams(window.location.search).get("host");
    const origin = hostParam || document.referrer || undefined;
    void recordWidgetPing({ workspaceId, origin }).catch(() => {
      // Heartbeat failures must never disrupt the embedded widget.
    });
  }, [config, isEmbedded, isPreview, recordWidgetPing, workspaceId]);

  useEffect(() => {
    if (!config || typeof window === "undefined" || isPreviewMode()) return;
    window.parent?.postMessage(
      {
        type: "resolvd:config",
        config: {
          primaryColor: config.primaryColor,
          position: config.position,
          marginBottom: config.marginBottom,
          marginSide: config.marginSide,
          borderRadius: config.borderRadius,
          soundEnabled: config.soundEnabled,
          proactiveEnabled: config.proactiveEnabled,
          proactiveDelaySeconds: config.proactiveDelaySeconds,
          proactiveMessage: config.proactiveMessage,
          title: config.title,
        },
      },
      "*",
    );
  }, [config]);

  useEffect(() => {
    if (!config || !visitorSessionId || sessionState) return;
    // Read the URL directly so a pre-hydration render can't start a session.
    if (isPreviewMode()) return;
    let cancelled = false;

    void startOrResume({
      workspaceId,
      visitorSessionId,
    }).then((res) => {
      if (cancelled) return;
      setSessionState({
        conversationId: res.conversationId,
        threadId: res.threadId,
        mode: res.mode,
        hasLeadInfo: res.hasLeadInfo,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [config, visitorSessionId, sessionState, startOrResume, workspaceId]);

  const handleStartChat = useCallback((initialPrompt?: string) => {
    if (initialPrompt) {
      setPendingPrompt(initialPrompt);
    }
    setActiveTab("chat");
  }, []);

  const handleOpenArticle = useCallback((slug: string) => {
    setSelectedArticleSlug(slug);
    setActiveTab("help");
  }, []);

  const handleConsumePendingPrompt = useCallback(() => {
    setPendingPrompt(null);
  }, []);

  if (config === undefined) {
    return (
      <div role="status" aria-label="Loading chat" className="h-dvh w-full p-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-10 h-9 w-full" />
        <Skeleton className="mt-6 w-2/3" />
        <Skeleton className="mt-3 w-1/2" />
      </div>
    );
  }

  if (config === null) {
    return (
      <div className="flex h-dvh w-full flex-col justify-center p-6">
        <p className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          Chat unavailable
        </p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          This support workspace could not be found.
        </p>
      </div>
    );
  }

  return (
    <div
      className="flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground"
      style={widgetTokens(config)}
    >
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 bg-primary px-4 text-primary-foreground">
        <div className="flex min-w-0 items-center gap-3">
          {config.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- workspace upload
            <img
              src={config.logoUrl}
              alt={config.workspaceName}
              className="size-8 shrink-0 object-cover"
            />
          ) : (
            <ResolvdLogoMark className="size-5" />
          )}
          <div className="min-w-0">
            <h1 className="truncate text-[15px] leading-5 font-semibold tracking-[-0.01em]">
              {config.title}
            </h1>
            <p className="truncate text-xs leading-4">{config.subtitle}</p>
          </div>
        </div>

        {isEmbedded && (
          <button
            type="button"
            aria-label="Close chat"
            onClick={() =>
              window.parent?.postMessage({ type: "resolvd:close" }, "*")
            }
            className="flex size-9 shrink-0 items-center justify-center hover:bg-primary-foreground/15 focus-visible:outline-primary-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        {activeTab === "home" && (
          <WidgetHomeView
            config={config}
            articles={articles}
            onStartChat={handleStartChat}
            onOpenArticle={handleOpenArticle}
            onOpenHelp={() => {
              setSelectedArticleSlug(null);
              setActiveTab("help");
            }}
          />
        )}

        {activeTab === "chat" && (
          <WidgetChatView
            workspaceId={workspaceId}
            config={config}
            visitorSessionId={visitorSessionId}
            conversationId={sessionState?.conversationId ?? null}
            threadId={sessionState?.threadId ?? null}
            mode={liveStatus?.mode ?? sessionState?.mode ?? "ai"}
            assignedAgentName={liveStatus?.assignedAgentName ?? null}
            hasLeadInfo={
              liveStatus?.hasLeadInfo ?? sessionState?.hasLeadInfo ?? false
            }
            onLeadSubmitted={() =>
              setSessionState((prev) =>
                prev ? { ...prev, hasLeadInfo: true } : prev,
              )
            }
            onOpenArticle={handleOpenArticle}
            pendingPrompt={pendingPrompt}
            onConsumePendingPrompt={handleConsumePendingPrompt}
          />
        )}

        {activeTab === "help" && (
          <WidgetHelpView
            workspaceId={workspaceId}
            selectedSlug={selectedArticleSlug}
            onSelectSlug={setSelectedArticleSlug}
          />
        )}
      </main>

      <nav aria-label="Chat sections" className="shrink-0 border-t border-rule">
        <div className="grid grid-cols-3">
          {TABS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  if (item.id === "help" && activeTab === "help") {
                    setSelectedArticleSlug(null);
                  }
                  setActiveTab(item.id);
                }}
                className={cn(
                  "-mt-px h-11 border-t text-[13px] transition-colors focus-visible:-outline-offset-2",
                  isActive
                    ? "border-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {!config.hideBranding && (
          <div className="flex h-7 items-center justify-center gap-1.5 border-t border-border text-[11px] text-muted-foreground">
            Runs on
            <ResolvdLogoMark className="size-2.5" />
            Resolvd
          </div>
        )}
      </nav>
    </div>
  );
}
