"use client";

import { useUser } from "@clerk/nextjs";
import { usePaginatedQuery, useQuery } from "convex/react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  InboxConversationList,
  type InboxFilter,
  type InboxStatusFilter,
} from "@/components/inbox/InboxConversationList";
import { InboxThreadPane } from "@/components/inbox/InboxThreadPane";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

export default function InboxPage() {
  // useSearchParams requires a Suspense boundary for static rendering.
  return (
    <Suspense fallback={null}>
      <InboxPageContent />
    </Suspense>
  );
}

function InboxPageContent() {
  const { user } = useUser();
  const searchParams = useSearchParams();
  const linkedConversationId = searchParams.get("conversation") as
    | Id<"conversations">
    | null;
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [statusFilter, setStatusFilter] = useState<InboxStatusFilter>("all");
  const [selectedId, setSelectedId] = useState<Id<"conversations"> | null>(
    linkedConversationId,
  );
  const [mobileShowThread, setMobileShowThread] = useState(
    Boolean(linkedConversationId),
  );

  const counts = useQuery(api.inbox.getInboxCounts);
  const { results, status, loadMore } = usePaginatedQuery(
    api.inbox.listConversations,
    {
      filter,
      ...(statusFilter !== "all" ? { status: statusFilter } : {}),
    },
    { initialNumItems: 25 },
  );

  const activeConversationId =
    selectedId ?? (results.length > 0 ? results[0]._id : null);

  function handleSelectConversation(id: Id<"conversations">) {
    setSelectedId(id);
    setMobileShowThread(true);
  }

  return (
    <div className="grid h-full grid-cols-1 overflow-hidden @3xl/main:grid-cols-[340px_minmax(0,1fr)]">
      <div
        className={cn(
          "h-full min-w-0 overflow-hidden",
          mobileShowThread ? "hidden @3xl/main:block" : "block",
        )}
      >
        <InboxConversationList
          filter={filter}
          onFilterChange={setFilter}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          counts={counts}
          conversations={results}
          paginationStatus={status}
          onLoadMore={() => loadMore(25)}
          selectedId={activeConversationId}
          onSelect={handleSelectConversation}
        />
      </div>

      <div
        className={cn(
          "h-full min-w-0 overflow-hidden",
          mobileShowThread ? "block" : "hidden @3xl/main:block",
        )}
      >
        <InboxThreadPane
          conversationId={activeConversationId}
          currentUserId={user?.id ?? null}
          onBackMobile={() => setMobileShowThread(false)}
        />
      </div>
    </div>
  );
}
