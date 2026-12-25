"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Id } from "@/convex/_generated/dataModel";

export interface PublicWidgetConfig {
  workspaceId: Id<"workspaces">;
  workspaceName: string;
  primaryColor: string;
  backgroundColor: string;
  textColor: string;
  borderRadius: number;
  marginBottom: number;
  marginSide: number;
  position: "bottom-right" | "bottom-left";
  title: string;
  subtitle: string;
  logoUrl: string | null;
  soundEnabled: boolean;
  proactiveEnabled: boolean;
  proactiveDelaySeconds: number;
  proactiveMessage: string;
  leadGateEnabled: boolean;
  leadGateFields: {
    name: boolean;
    email: boolean;
    phone: boolean;
  };
  faqs: Array<{ question: string; answer?: string }>;
  hideBranding: boolean;
}

export interface PublicArticleSummary {
  _id: Id<"articles">;
  title: string;
  slug: string;
  category: string;
  isPopular: boolean;
  excerpt: string;
  updatedAt: number;
}

interface WidgetHomeViewProps {
  config: PublicWidgetConfig;
  articles: PublicArticleSummary[] | undefined;
  onStartChat: (initialPrompt?: string) => void;
  onOpenArticle: (slug: string) => void;
  onOpenHelp: () => void;
}

export function WidgetHomeView({
  config,
  articles,
  onStartChat,
  onOpenArticle,
  onOpenHelp,
}: WidgetHomeViewProps) {
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const popularArticles = (articles ?? [])
    .filter((a) => a.isPopular)
    .slice(0, 3);
  const featuredArticles =
    popularArticles.length > 0
      ? popularArticles
      : (articles ?? []).slice(0, 3);

  return (
    <div className="flex-1 overflow-y-auto">
      <section className="border-b border-rule px-4 py-6">
        <h2 className="text-[28px] leading-[1.05] font-semibold tracking-[-0.035em]">
          How can we help?
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {config.proactiveMessage ||
            "Ask the AI assistant, or reach our support team."}
        </p>
        <Button onClick={() => onStartChat()} className="mt-5 w-full">
          Start a conversation
        </Button>
      </section>

      {config.faqs.length > 0 && (
        <section>
          <h3 className="signal-label border-b border-border px-4 pt-5 pb-3">
            Common questions
          </h3>
          {config.faqs.map((faq, index) => {
            const isOpen = expandedFaq === index;
            const Icon = isOpen ? Minus : Plus;
            return (
              <div
                key={`${faq.question}-${index}`}
                className="border-b border-border"
              >
                <button
                  type="button"
                  aria-expanded={faq.answer ? isOpen : undefined}
                  onClick={() => {
                    if (!faq.answer) {
                      onStartChat(faq.question);
                      return;
                    }
                    setExpandedFaq(isOpen ? null : index);
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-tile focus-visible:-outline-offset-2"
                >
                  {faq.question}
                  {faq.answer && <Icon className="size-3.5 shrink-0" aria-hidden />}
                </button>
                {isOpen && faq.answer && (
                  <div className="px-4 pb-4 text-sm leading-6">
                    <p className="whitespace-pre-wrap text-muted-foreground">
                      {faq.answer}
                    </p>
                    <button
                      type="button"
                      onClick={() => onStartChat(faq.question)}
                      className="mt-2 underline underline-offset-4"
                    >
                      Ask about this in chat
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {featuredArticles.length > 0 && (
        <section>
          <div className="flex items-end justify-between border-b border-border px-4 pt-5 pb-3">
            <h3 className="signal-label">Help articles</h3>
            <button
              type="button"
              onClick={onOpenHelp}
              className="text-[13px] leading-none underline underline-offset-4"
            >
              See all
            </button>
          </div>
          {featuredArticles.map((article) => (
            <button
              key={article._id}
              type="button"
              onClick={() => onOpenArticle(article.slug)}
              className="flex min-h-11 w-full items-center justify-between gap-4 border-b border-border px-4 py-2.5 text-left hover:bg-tile focus-visible:-outline-offset-2"
            >
              <span className="truncate text-sm">{article.title}</span>
              <span className="data max-w-28 shrink-0 truncate text-[11px] text-muted-foreground">
                {article.category}
              </span>
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
