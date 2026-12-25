"use client";

import { useSmoothText, useUIMessages, type UIMessage } from "@convex-dev/agent/react";
import usePresence from "@convex-dev/presence/react";
import { useMutation, useQuery } from "convex/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PendingBars } from "@/components/datamatics/Skeleton";
import { ERROR_TEXT, INPUT, TEXTAREA } from "@/components/datamatics/styles";
import { MarkdownPreview } from "@/components/knowledge-base/MarkdownPreview";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import type { PublicWidgetConfig } from "./WidgetHomeView";

interface Citation {
  title: string;
  sourceType: "article" | "document" | "website" | "unknown";
  sourceId: string;
  url?: string;
  slug?: string;
}

interface WidgetChatViewProps {
  workspaceId: Id<"workspaces">;
  config: PublicWidgetConfig;
  visitorSessionId: string;
  conversationId: Id<"conversations"> | null;
  threadId: string | null;
  mode: "ai" | "human";
  assignedAgentName: string | null;
  hasLeadInfo: boolean;
  onLeadSubmitted: () => void;
  onOpenArticle: (slug: string) => void;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
}

interface RoomUserData {
  role?: "agent" | "visitor";
  name?: string;
  isTyping?: boolean;
}

function WidgetPresenceBridge({
  conversationId,
  visitorSessionId,
  onAgentTypingChange,
}: {
  conversationId: Id<"conversations">;
  visitorSessionId: string;
  onAgentTypingChange: (agentName: string | null) => void;
}) {
  const presenceState = usePresence(
    api.presence,
    `conv:${conversationId}`,
    `visitor:${visitorSessionId}`,
    10_000,
  );

  useEffect(() => {
    const typingAgent = (presenceState ?? []).find((entry) => {
      if (!entry.online || !entry.userId.startsWith("agent:")) return false;
      const data = entry.data as RoomUserData | undefined;
      return Boolean(data?.isTyping);
    });

    if (typingAgent) {
      const data = typingAgent.data as RoomUserData | undefined;
      onAgentTypingChange(data?.name || "Agent");
    } else {
      onAgentTypingChange(null);
    }
  }, [presenceState, onAgentTypingChange]);

  return null;
}

function getMessageText(message: UIMessage): string {
  if (typeof message.text === "string" && message.text.length > 0) {
    return message.text;
  }
  return (message.parts ?? [])
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("");
}

function AssistantMessageBubble({
  message,
  citations,
  onOpenArticle,
}: {
  message: UIMessage;
  citations: Citation[];
  onOpenArticle: (slug: string) => void;
}) {
  const rawText = getMessageText(message);
  const [visibleText] = useSmoothText(rawText, {
    charsPerSec: 120,
    startStreaming: message.status === "streaming",
  });

  const displayText =
    message.status === "streaming" ? visibleText || rawText : rawText;

  return (
    <div className="space-y-2">
      <div className="border-l border-rule pl-3.5">
        {displayText ? (
          <MarkdownPreview content={displayText} />
        ) : message.status === "failed" ? (
          <p className="text-sm leading-6">
            The reply didn&apos;t come through. A teammate will follow up.
          </p>
        ) : (
          <span
            role="status"
            className="signal-label inline-flex items-center gap-2"
          >
            <PendingBars />
            Thinking
          </span>
        )}
      </div>

      {citations.length > 0 && (
        <ul className="space-y-1 pl-3.5 text-[13px] leading-5">
          {citations.map((citation, idx) => (
            <li key={`${citation.sourceId}-${idx}`} className="truncate">
              {citation.sourceType === "article" && citation.slug ? (
                <button
                  type="button"
                  onClick={() => onOpenArticle(citation.slug!)}
                  className="max-w-full truncate underline underline-offset-4"
                >
                  {citation.title}
                </button>
              ) : citation.url ? (
                <a
                  href={citation.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  {citation.title}
                </a>
              ) : (
                <span className="text-muted-foreground">{citation.title}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function WidgetChatView({
  workspaceId,
  config,
  visitorSessionId,
  conversationId,
  threadId,
  mode,
  assignedAgentName,
  hasLeadInfo,
  onLeadSubmitted,
  onOpenArticle,
  pendingPrompt,
  onConsumePendingPrompt,
}: WidgetChatViewProps) {
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [typingAgentName, setTypingAgentName] = useState<string | null>(null);

  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isVisitorTypingRef = useRef(false);

  const sendVisitorMessage = useMutation(api.widget.sendVisitorMessage);
  const submitLeadCapture = useMutation(api.widget.submitLeadCapture);
  const setVisitorTyping = useMutation(api.presence.setVisitorTyping);

  const messagesResult = useUIMessages(
    api.widget.listWidgetMessages,
    threadId
      ? {
          workspaceId,
          threadId,
          visitorSessionId,
        }
      : "skip",
    { initialNumItems: 30, stream: true },
  );

  const citationDocs = useQuery(
    api.widget.getWidgetThreadCitations,
    threadId
      ? {
          workspaceId,
          threadId,
          visitorSessionId,
        }
      : "skip",
  );

  const citationsByMessageId = useMemo(() => {
    const map = new Map<string, Citation[]>();
    for (const doc of citationDocs ?? []) {
      map.set(doc.messageId, doc.citations);
    }
    return map;
  }, [citationDocs]);

  const messages = useMemo(
    () => messagesResult.results ?? [],
    [messagesResult.results],
  );

  const lastMessageText = messages[messages.length - 1]?.text;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, lastMessageText, typingAgentName]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (isVisitorTypingRef.current && conversationId) {
        isVisitorTypingRef.current = false;
        void setVisitorTyping({
          workspaceId,
          conversationId,
          visitorSessionId,
          isTyping: false,
        });
      }
    };
  }, [conversationId, setVisitorTyping, visitorSessionId, workspaceId]);

  function notifyVisitorTyping(nextText: string) {
    if (!conversationId) return;
    const hasText = nextText.trim().length > 0;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (!hasText) {
      if (isVisitorTypingRef.current) {
        isVisitorTypingRef.current = false;
        void setVisitorTyping({
          workspaceId,
          conversationId,
          visitorSessionId,
          isTyping: false,
        });
      }
      return;
    }

    if (!isVisitorTypingRef.current) {
      isVisitorTypingRef.current = true;
      void setVisitorTyping({
        workspaceId,
        conversationId,
        visitorSessionId,
        isTyping: true,
      });
    }

    typingTimeoutRef.current = setTimeout(() => {
      if (isVisitorTypingRef.current) {
        isVisitorTypingRef.current = false;
        void setVisitorTyping({
          workspaceId,
          conversationId,
          visitorSessionId,
          isTyping: false,
        });
      }
    }, 3000);
  }

  useEffect(() => {
    if (!pendingPrompt || !conversationId || !threadId) {
      return;
    }
    if (config.leadGateEnabled && !hasLeadInfo) {
      return;
    }

    const promptToSend = pendingPrompt;
    onConsumePendingPrompt();
    void Promise.resolve().then(async () => {
      setIsSending(true);
      setSendError(null);
      try {
        await sendVisitorMessage({
          workspaceId,
          conversationId,
          visitorSessionId,
          message: promptToSend,
        });
      } catch (err) {
        setSendError(
          err instanceof Error ? err.message : "Failed to send message",
        );
      } finally {
        setIsSending(false);
      }
    });
  }, [
    pendingPrompt,
    conversationId,
    threadId,
    config.leadGateEnabled,
    hasLeadInfo,
    onConsumePendingPrompt,
    sendVisitorMessage,
    workspaceId,
    visitorSessionId,
  ]);

  const showLeadGate = config.leadGateEnabled && !hasLeadInfo;

  async function handleLeadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!conversationId) return;

    setLeadError(null);
    setLeadSubmitting(true);
    try {
      await submitLeadCapture({
        workspaceId,
        conversationId,
        visitorSessionId,
        ...(config.leadGateFields.name && leadName.trim()
          ? { name: leadName.trim() }
          : {}),
        ...(config.leadGateFields.email && leadEmail.trim()
          ? { email: leadEmail.trim() }
          : {}),
        ...(config.leadGateFields.phone && leadPhone.trim()
          ? { phone: leadPhone.trim() }
          : {}),
      });
      onLeadSubmitted();
    } catch (err) {
      setLeadError(
        err instanceof Error ? err.message : "Unable to save contact details",
      );
    } finally {
      setLeadSubmitting(false);
    }
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || !conversationId || isSending) return;

    setInput("");
    notifyVisitorTyping("");
    setSendError(null);
    setIsSending(true);
    try {
      await sendVisitorMessage({
        workspaceId,
        conversationId,
        visitorSessionId,
        message: trimmed,
      });
    } catch (err) {
      setInput(trimmed);
      setSendError(
        err instanceof Error ? err.message : "Failed to send message",
      );
    } finally {
      setIsSending(false);
    }
  }

  if (showLeadGate) {
    return (
      <div className="flex-1 overflow-y-auto p-5">
        <h2 className="text-[20px] leading-7 font-semibold tracking-[-0.02em]">
          Before you start
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Leave your details so a person can follow up if needed.
        </p>
        <form onSubmit={handleLeadSubmit} className="mt-6 space-y-5">
          {config.leadGateFields.name && (
            <label className="block space-y-2">
              <span className="signal-label block">Name</span>
              <input
                type="text"
                required
                autoComplete="name"
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                placeholder="Alex Rivera"
                className={INPUT}
              />
            </label>
          )}
          {config.leadGateFields.email && (
            <label className="block space-y-2">
              <span className="signal-label block">Email</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={leadEmail}
                onChange={(e) => setLeadEmail(e.target.value)}
                placeholder="alex@example.com"
                className={INPUT}
              />
            </label>
          )}
          {config.leadGateFields.phone && (
            <label className="block space-y-2">
              <span className="signal-label block">Phone</span>
              <input
                type="tel"
                required
                autoComplete="tel"
                value={leadPhone}
                onChange={(e) => setLeadPhone(e.target.value)}
                placeholder="+1 555 234 5678"
                className={INPUT}
              />
            </label>
          )}
          {leadError && (
            <p role="alert" className={ERROR_TEXT}>
              {leadError}
            </p>
          )}
          <Button
            type="submit"
            disabled={leadSubmitting || !conversationId}
            className="w-full"
          >
            {leadSubmitting ? "Saving" : "Continue to chat"}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {conversationId && (
        <WidgetPresenceBridge
          conversationId={conversationId}
          visitorSessionId={visitorSessionId}
          onAgentTypingChange={setTypingAgentName}
        />
      )}

      <div className="flex h-9 shrink-0 items-center border-b border-border px-4 text-[13px] text-muted-foreground">
        {mode === "human"
          ? `Talking to ${assignedAgentName ?? "a person on the team"}`
          : "Talking to the AI assistant"}
      </div>

      <div aria-live="polite" className="flex-1 space-y-5 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <p className="border-l border-rule pl-3.5 text-sm leading-6">
            Ask anything about {config.workspaceName}. Answers come from the help
            center.
          </p>
        ) : (
          messages.map((message) => {
            if (message.role === "user") {
              return (
                <div key={message.id} className="flex justify-end">
                  <div className="max-w-[85%] bg-primary px-3.5 py-2 text-sm leading-6 break-words whitespace-pre-wrap text-primary-foreground">
                    {getMessageText(message)}
                  </div>
                </div>
              );
            }

            if (message.role === "assistant") {
              return (
                <AssistantMessageBubble
                  key={message.id}
                  message={message}
                  citations={citationsByMessageId.get(message.id) ?? []}
                  onOpenArticle={onOpenArticle}
                />
              );
            }

            return null;
          })
        )}

        {typingAgentName && (
          <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <PendingBars />
            {typingAgentName === "Agent"
              ? "Someone is typing"
              : `${typingAgentName} is typing`}
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      <form onSubmit={handleSend} className="border-t border-rule p-3">
        {sendError && (
          <p role="alert" className={cn(ERROR_TEXT, "mb-2")}>
            {sendError}
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            rows={1}
            aria-label="Message"
            value={input}
            onChange={(e) => {
              const val = e.target.value;
              setInput(val);
              notifyVisitorTyping(val);
            }}
            onBlur={() => notifyVisitorTyping("")}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Write a message"
            className={cn(TEXTAREA, "max-h-28 min-h-9 flex-1 resize-none py-1.5")}
          />
          <Button
            type="submit"
            disabled={!input.trim() || !conversationId || isSending}
          >
            {isSending ? "Sending" : "Send"}
          </Button>
        </div>
      </form>
    </div>
  );
}
