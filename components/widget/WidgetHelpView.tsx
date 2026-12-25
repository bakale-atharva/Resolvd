"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { Skeleton } from "@/components/datamatics/Skeleton";
import { INPUT } from "@/components/datamatics/styles";
import { MarkdownPreview } from "@/components/knowledge-base/MarkdownPreview";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

interface WidgetHelpViewProps {
  workspaceId: Id<"workspaces">;
  selectedSlug: string | null;
  onSelectSlug: (slug: string | null) => void;
}

export function WidgetHelpView({
  workspaceId,
  selectedSlug,
  onSelectSlug,
}: WidgetHelpViewProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const articles = useQuery(api.widget.searchPublicArticles, {
    workspaceId,
    searchQuery: searchQuery.trim() || undefined,
  });

  const activeArticle = useQuery(
    api.widget.getPublicArticle,
    selectedSlug ? { workspaceId, slug: selectedSlug } : "skip",
  );

  if (selectedSlug) {
    return (
      <div className="flex flex-1 flex-col overflow-hidden">
        <button
          type="button"
          onClick={() => onSelectSlug(null)}
          className="h-11 shrink-0 border-b border-border px-4 text-left text-[13px] underline underline-offset-4 focus-visible:-outline-offset-2"
        >
          Back to all articles
        </button>

        <div className="flex-1 overflow-y-auto p-4">
          {activeArticle === undefined ? (
            <div role="status" aria-label="Loading article" className="space-y-3">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="w-full" />
              <Skeleton className="w-5/6" />
            </div>
          ) : activeArticle === null ? (
            <p className="text-sm leading-6">
              This article is no longer available.
            </p>
          ) : (
            <article className="space-y-4">
              <div>
                <p className="signal-label">{activeArticle.category}</p>
                <h2 className="mt-3 text-[24px] leading-[1.15] font-semibold tracking-[-0.03em]">
                  {activeArticle.title}
                </h2>
              </div>
              {activeArticle.coverUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- workspace upload
                <img
                  src={activeArticle.coverUrl}
                  alt=""
                  className="max-h-40 w-full border border-rule object-cover"
                />
              )}
              <MarkdownPreview content={activeArticle.contentMarkdown} />
            </article>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b border-rule p-3">
        <input
          type="search"
          aria-label="Search help articles"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search help articles"
          className={INPUT}
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {articles === undefined ? (
          <div role="status" aria-label="Loading articles" className="space-y-5 p-4">
            <Skeleton className="w-2/3" />
            <Skeleton className="w-1/2" />
            <Skeleton className="w-3/5" />
          </div>
        ) : articles.length === 0 ? (
          <div className="p-4 text-sm leading-6">
            <p className="font-medium">
              {searchQuery.trim() ? "No articles match" : "No articles yet"}
            </p>
            <p className="text-muted-foreground">
              Ask your question in Chat instead.
            </p>
          </div>
        ) : (
          articles.map((article) => (
            <button
              key={article._id}
              type="button"
              onClick={() => onSelectSlug(article.slug)}
              className="block w-full border-b border-border px-4 py-3 text-left hover:bg-tile focus-visible:-outline-offset-2"
            >
              <span className="block text-sm font-medium">{article.title}</span>
              {article.excerpt && (
                <span className="mt-0.5 line-clamp-2 text-[13px] leading-5 text-muted-foreground">
                  {article.excerpt}
                </span>
              )}
              <span className="data mt-1 block text-[11px] text-muted-foreground">
                {article.category}
                {article.isPopular && " · popular"}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
