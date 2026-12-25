"use client";

import { useState } from "react";
import { Segmented } from "@/components/datamatics/Segmented";
import { StageGauge } from "@/components/datamatics/StageGauge";
import { Tabs } from "@/components/datamatics/Tabs";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type View = "chat" | "inbox" | "leads";

const QUESTIONS = [
  {
    id: "takeover",
    short: "Takeover",
    question: "Can a person join the chat?",
    answer:
      "Yes. Anyone on your team can take over from the inbox. The AI stops replying, and the visitor keeps the same conversation.",
    source: "Taking over from the AI",
  },
  {
    id: "sources",
    short: "Sources",
    question: "Where do the answers come from?",
    answer:
      "From the articles you publish, the documents you upload and the websites you crawl. Each answer lists the sources it used.",
    source: "How the knowledge base works",
  },
  {
    id: "styling",
    short: "Styling",
    question: "Will it clash with our site's styles?",
    answer:
      "No. The chat runs in its own frame, so your styles and ours never meet. You choose its colours in the customizer.",
    source: "Installing the widget",
  },
] as const;

const SAMPLE_LEADS = [
  { name: "Sample Bakery", stage: "unstarted", status: "New" },
  { name: "Example Studio", stage: "started", status: "Contacted" },
  { name: "Placeholder Ltd", stage: "completed", status: "Closed" },
] as const;

export function ProductPreview() {
  const [view, setView] = useState<View>("chat");
  const [questionId, setQuestionId] = useState<string>(QUESTIONS[0].id);
  const [takenOver, setTakenOver] = useState(false);
  const active = QUESTIONS.find((q) => q.id === questionId) ?? QUESTIONS[0];

  return (
    <figure>
      <div className="border border-rule bg-background">
        <Tabs
          label="Product illustration"
          value={view}
          onChange={setView}
          className="px-4 md:px-6"
          options={[
            { value: "chat", label: "Chat" },
            { value: "inbox", label: "Inbox" },
            { value: "leads", label: "Leads" },
          ]}
        />

        <div className="min-h-[340px]">
          {view === "chat" && (
            <div className="grid md:grid-cols-[260px_minmax(0,1fr)]">
              <div className="border-b border-rule p-4 md:border-r md:border-b-0 md:p-6">
                <p className="signal-label mb-3">Ask about</p>
                <Segmented
                  label="Sample question"
                  name="preview-question"
                  value={questionId}
                  onChange={setQuestionId}
                  className="md:w-full md:flex-col"
                  options={QUESTIONS.map((q) => ({
                    value: q.id,
                    label: q.short,
                    ariaLabel: q.question,
                  }))}
                />
              </div>
              <div aria-live="polite" className="space-y-6 p-4 md:p-6">
                <div className="flex justify-end">
                  <p className="inverted max-w-[85%] px-3.5 py-2 text-sm leading-6">
                    {active.question}
                  </p>
                </div>
                <div>
                  <p className="signal-label mb-2">AI assistant</p>
                  <div className="max-w-[60ch] border-l border-rule pl-3.5">
                    <p className="text-[14.5px] leading-[1.7]">
                      {active.answer}
                    </p>
                    <p className="mt-2 text-[13px] text-muted-foreground">
                      Source: {active.source}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {view === "inbox" && (
            <div>
              <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-2.5 md:px-6">
                <p className="text-[17px] font-semibold tracking-[-0.02em]">
                  Sample visitor
                </p>
                <Button
                  size="sm"
                  variant={takenOver ? "outline" : "default"}
                  onClick={() => setTakenOver((value) => !value)}
                >
                  {takenOver ? "Hand back to AI" : "Take over"}
                </Button>
              </div>
              <div aria-live="polite" className="space-y-6 p-4 md:p-6">
                <div>
                  <p className="signal-label mb-2">Visitor</p>
                  <p className="border-l border-rule pl-3.5 text-sm leading-6">
                    Can we add our PDF onboarding guide?
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <p className="signal-label">
                    {takenOver ? "You" : "AI assistant"}
                  </p>
                  <p className="inverted max-w-[85%] px-3.5 py-2 text-sm leading-6">
                    {takenOver
                      ? "Hi, I'm picking this up. Send it over and I'll add it for you."
                      : "Yes. Upload it under Knowledge base, Documents. Answers can use it once it is ready."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {view === "leads" && (
            <ul>
              {SAMPLE_LEADS.map((lead) => (
                <li
                  key={lead.name}
                  className={cn(
                    "flex h-14 items-center justify-between gap-4 border-b border-border px-4 md:px-6",
                  )}
                >
                  <span className="truncate text-sm">{lead.name}</span>
                  <span className="inline-flex w-32 shrink-0 items-center gap-2.5 text-[13px]">
                    <StageGauge stage={lead.stage} />
                    {lead.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <figcaption className="mt-3 text-[13px] text-muted-foreground">
        An illustration with made-up people and messages.
      </figcaption>
    </figure>
  );
}
