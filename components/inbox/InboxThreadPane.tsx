"use client";

import {
  useSmoothText,
  useUIMessages,
  type UIMessage,
} from "@convex-dev/agent/react";
import usePresence from "@convex-dev/presence/react";
import { useMutation, useQuery } from "convex/react";
import { ArrowLeft } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/datamatics/Avatar";
import { PendingBars, Skeleton } from "@/components/datamatics/Skeleton";
import { StateFrame } from "@/components/datamatics/StateFrame";
import {
  ERROR_TEXT,
  HELP_TEXT,
  SELECT,
  TEXTAREA,
} from "@/components/datamatics/styles";
import { MarkdownPreview } from "@/components/knowledge-base/MarkdownPreview";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

interface RoomUserData {
  role?: "agent" | "visitor";
  name?: string;
  imageUrl?: string | null;
  isTyping?: boolean;
}

interface ViewerPresence {
  userId: string;
  name: string;
  imageUrl: string | null;
}

interface RoomPresenceSnapshot {
  viewers: ViewerPresence[];
  visitorOnline: boolean;
  visitorTyping: boolean;
}

function InboxPresenceBridge({
  conversationId,
  currentUserId,
  onSnapshot,
}: {
  conversationId: Id<"conversations">;
  currentUserId: string;
  onSnapshot: (snapshot: RoomPresenceSnapshot) => void;
}) {
  const presenceState = usePresence(
    api.presence,
    `conv:${conversationId}`,
    `agent:${currentUserId}`,
    10_000,
  );

  useEffect(() => {
    const entries = presenceState ?? [];
    const viewers: ViewerPresence[] = [];
    let visitorOnline = false;
    let visitorTyping = false;

    for (const entry of entries) {
      if (!entry.online) continue;
      const data = entry.data as RoomUserData | undefined;
      if (entry.userId.startsWith("agent:")) {
        viewers.push({
          userId: entry.userId,
          name: data?.name || "Team Member",
          imageUrl: data?.imageUrl ?? null,
        });
      } else if (entry.userId.startsWith("visitor:")) {
        visitorOnline = true;
        if (data?.isTyping) {
          visitorTyping = true;
        }
      }
    }

    onSnapshot({ viewers, visitorOnline, visitorTyping });
  }, [presenceState, onSnapshot]);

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

function AgentThreadBubble({
  message,
  citations,
}: {
  message: UIMessage;
  citations: {
    title: string;
    sourceType: "article" | "document" | "website" | "unknown";
    sourceId: string;
    url?: string;
    slug?: string;
  }[];
}) {
  const rawText = getMessageText(message);
  const [visibleText] = useSmoothText(rawText, {
    charsPerSec: 120,
    startStreaming: message.status === "streaming",
  });

  const displayText =
    message.status === "streaming" ? visibleText || rawText : rawText;

  return (
    <div className="flex flex-col items-end gap-2">
      <span className="signal-label">{message.agentName || "Resolvd AI"}</span>
      <div className="inverted max-w-[85%] px-3.5 py-2 text-sm leading-6 [&_a]:text-background [&_code]:bg-background/15 [&_code]:text-background [&_pre]:border-background/30 [&_pre]:bg-transparent [&_pre]:text-background">
        {displayText ? (
          <MarkdownPreview content={displayText} />
        ) : message.status === "failed" ? (
          "The AI reply failed. Take over to answer yourself."
        ) : (
          <span role="status" className="inline-flex items-center gap-2">
            <PendingBars />
            Writing a reply
          </span>
        )}
      </div>
      {citations.length > 0 && (
        <div className="data flex max-w-[85%] flex-wrap justify-end gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
          <span>Sources</span>
          {citations.map((c, idx) =>
            c.url ? (
              <a
                key={`${c.sourceId}-${idx}`}
                href={c.url}
                target="_blank"
                rel="noopener noreferrer"
                className="max-w-[200px] truncate underline hover:text-foreground"
              >
                {c.title}
              </a>
            ) : (
              <span
                key={`${c.sourceId}-${idx}`}
                className="max-w-[200px] truncate"
              >
                {c.title}
              </span>
            ),
          )}
        </div>
      )}
    </div>
  );
}

interface InboxThreadPaneProps {
  conversationId: Id<"conversations"> | null;
  currentUserId: string | null;
  onBackMobile: () => void;
}

export function InboxThreadPane({
  conversationId,
  currentUserId,
  onBackMobile,
}: InboxThreadPaneProps) {
  const [replyText, setReplyText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [presenceSnapshot, setPresenceSnapshot] =
    useState<RoomPresenceSnapshot>({
      viewers: [],
      visitorOnline: false,
      visitorTyping: false,
    });

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const detail = useQuery(
    api.inbox.getConversationDetail,
    conversationId ? { conversationId } : "skip",
  );
  const members = useQuery(api.memberships.listWorkspaceMembers);

  const messagesResult = useUIMessages(
    api.inbox.listInboxMessages,
    conversationId && detail?.conversation.threadId
      ? { conversationId, threadId: detail.conversation.threadId }
      : "skip",
    { initialNumItems: 40, stream: true },
  );

  const markAsRead = useMutation(api.inbox.markAsRead);
  const assignConversation = useMutation(api.inbox.assignConversation);
  const updateStatus = useMutation(api.inbox.updateConversationStatus);
  const toggleAiTakeover = useMutation(api.inbox.toggleAiTakeover);
  const sendAgentReply = useMutation(api.inbox.sendAgentReply);
  const setAgentTyping = useMutation(api.presence.setAgentTyping);

  const citationsByMessageId = useMemo(() => {
    const map = new Map<
      string,
      NonNullable<typeof detail>["citations"][number]["citations"]
    >();
    for (const doc of detail?.citations ?? []) {
      map.set(doc.messageId, doc.citations);
    }
    return map;
  }, [detail?.citations]);

  const messages = useMemo(
    () => messagesResult.results ?? [],
    [messagesResult.results],
  );

  // Auto-mark as read when viewing an unread conversation
  useEffect(() => {
    if (conversationId && detail && detail.conversation.unreadCount > 0) {
      void markAsRead({ conversationId });
    }
  }, [conversationId, detail, markAsRead]);

  // Scroll to bottom on new messages or visitor typing
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, presenceSnapshot.visitorTyping]);

  // Clear typing on unmount or conversation switch
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (isTypingRef.current && conversationId) {
        isTypingRef.current = false;
        void setAgentTyping({ conversationId, isTyping: false });
      }
    };
  }, [conversationId, setAgentTyping]);

  function notifyAgentTyping(nextText: string) {
    if (!conversationId) return;
    const hasText = nextText.trim().length > 0;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (!hasText) {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        void setAgentTyping({ conversationId, isTyping: false });
      }
      return;
    }

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      void setAgentTyping({ conversationId, isTyping: true });
    }

    typingTimeoutRef.current = setTimeout(() => {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        void setAgentTyping({ conversationId, isTyping: false });
      }
    }, 3000);
  }

  async function handleSend() {
    const trimmed = replyText.trim();
    if (!trimmed || !conversationId || isSending) return;

    setReplyText("");
    notifyAgentTyping("");
    setSendError(null);
    setIsSending(true);
    try {
      await sendAgentReply({ conversationId, body: trimmed });
    } catch (err) {
      setReplyText(trimmed);
      setSendError(
        err instanceof Error ? err.message : "Failed to send reply",
      );
    } finally {
      setIsSending(false);
    }
  }

  if (!conversationId) {
    return (
      <section className="hidden h-full p-6 @3xl/main:block">
        <StateFrame
          title="No conversation open"
          body="Pick one on the left to read it, reply, or take over from the AI."
        />
      </section>
    );
  }

  if (detail === undefined) {
    return (
      <section role="status" aria-label="Loading conversation" className="h-full">
        <div className="flex h-[72px] items-center border-b border-rule px-4">
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="space-y-8 p-6">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="ml-auto h-16 w-3/5" />
          <Skeleton className="h-10 w-2/5" />
        </div>
      </section>
    );
  }

  const { conversation } = detail;
  const visitorDisplay =
    conversation.visitorName || conversation.visitorEmail || "Website visitor";

  return (
    <section className="flex h-full flex-col">
      {currentUserId && (
        <InboxPresenceBridge
          conversationId={conversationId}
          currentUserId={currentUserId}
          onSnapshot={setPresenceSnapshot}
        />
      )}

      <header className="flex min-h-[72px] flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="outline"
            size="icon-lg"
            onClick={onBackMobile}
            aria-label="Back to conversations"
            className="@3xl/main:hidden"
          >
            <ArrowLeft aria-hidden />
          </Button>
          <div className="min-w-0">
            <h2 className="truncate text-[17px] leading-6 font-semibold tracking-[-0.02em]">
              {visitorDisplay}
            </h2>
            <div className="data flex flex-wrap items-center gap-x-4 text-[11px] leading-5 text-muted-foreground">
              {presenceSnapshot.visitorOnline && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="size-[7px] bg-state-completed"
                  />
                  Online
                </span>
              )}
              {conversation.visitorEmail && (
                <span className="truncate">{conversation.visitorEmail}</span>
              )}
              {conversation.visitorPhone && (
                <span>{conversation.visitorPhone}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {presenceSnapshot.viewers.length > 0 && (
            <div
              role="img"
              aria-label={`Viewing now: ${presenceSnapshot.viewers.map((v) => v.name).join(", ")}`}
              title={presenceSnapshot.viewers.map((v) => v.name).join(", ")}
              className="flex items-center -space-x-1.5 pr-1"
            >
              {presenceSnapshot.viewers.slice(0, 4).map((viewer) => (
                <Avatar key={viewer.userId} id={viewer.userId} name={viewer.name} />
              ))}
            </div>
          )}
          <select
            aria-label="Assign conversation"
            value={conversation.assignedToUserId ?? ""}
            onChange={(e) => {
              const val = e.target.value;
              void assignConversation({
                conversationId,
                assignedToUserId: val ? val : null,
              });
            }}
            className={cn(SELECT, "h-8 w-auto max-w-40 text-[13px]")}
          >
            <option value="">Unassigned</option>
            {(members ?? []).map((m) => (
              <option key={m.clerkUserId} value={m.clerkUserId}>
                {m.name}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              void updateStatus({
                conversationId,
                status: conversation.status === "open" ? "closed" : "open",
              })
            }
          >
            {conversation.status === "open" ? "Close" : "Reopen"}
          </Button>
          <Button
            variant={conversation.mode === "ai" ? "default" : "outline"}
            size="sm"
            onClick={() =>
              void toggleAiTakeover({
                conversationId,
                mode: conversation.mode === "ai" ? "human" : "ai",
              })
            }
          >
            {conversation.mode === "ai" ? "Take over" : "Hand back to AI"}
          </Button>
        </div>
      </header>

      <div aria-live="polite" className="flex-1 space-y-6 overflow-y-auto p-4 @3xl/main:p-6">
        {messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">No messages yet.</p>
        ) : (
          messages.map((message) => {
            if (message.role === "user") {
              return (
                <div key={message.id} className="space-y-2">
                  <span className="signal-label block">{visitorDisplay}</span>
                  <div className="max-w-[85%] border-l border-rule pl-3.5 text-sm leading-6 break-words whitespace-pre-wrap">
                    {getMessageText(message)}
                  </div>
                </div>
              );
            }
            if (message.role === "assistant") {
              return (
                <AgentThreadBubble
                  key={message.id}
                  message={message}
                  citations={citationsByMessageId.get(message.id) ?? []}
                />
              );
            }
            return null;
          })
        )}
        {presenceSnapshot.visitorTyping && (
          <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <PendingBars />
            {visitorDisplay} is typing
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      <div className="border-t border-rule p-4">
        {sendError && (
          <p role="alert" className={cn(ERROR_TEXT, "mb-2")}>
            {sendError}
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            aria-label="Reply"
            value={replyText}
            onChange={(e) => {
              const val = e.target.value;
              setReplyText(val);
              notifyAgentTyping(val);
            }}
            onBlur={() => notifyAgentTyping("")}
            onKeyDown={(e) => {
              // Enter sends; Shift+Enter inserts a newline. Skip while an IME
              // composition is active so confirming a candidate doesn't send.
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Write a reply"
            className={cn(TEXTAREA, "min-h-16 flex-1 resize-none")}
          />
          <Button
            onClick={() => void handleSend()}
            disabled={!replyText.trim() || isSending}
          >
            {isSending ? "Sending" : "Send"}
          </Button>
        </div>
        <p className={cn(HELP_TEXT, "mt-2")}>
          {conversation.mode === "ai" && "Replying takes over from the AI. "}
          <span className="pointer-coarse:hidden">
            <kbd className="data text-[11px]">Enter</kbd> sends,{" "}
            <kbd className="data text-[11px]">Shift Enter</kbd> adds a line.
          </span>
        </p>
      </div>
    </section>
  );
}
