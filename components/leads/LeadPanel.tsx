"use client";

import { useMutation } from "convex/react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { formatDay, formatTime } from "@/components/datamatics/format";
import { Overlay } from "@/components/datamatics/Overlay";
import { ERROR_TEXT, TEXTAREA } from "@/components/datamatics/styles";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import {
  leadTitle,
  OUTREACH_STEPS,
  sourceLabel,
  webHref,
  type Lead,
} from "./leadMeta";
import { LeadAnalysis } from "./LeadAnalysis";
import { StatusSelect } from "./StatusSelect";
import { FollowUpInput, OutcomeSelect, StepToggle } from "./TrackingControls";

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 px-5 py-3.5 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
      <dt className="signal-label sm:pt-1.5">{label}</dt>
      <dd className="min-w-0 text-sm leading-6 break-words whitespace-pre-wrap">
        {children}
      </dd>
    </div>
  );
}

function WebLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline"
    >
      {children}
      <ArrowUpRight className="ml-1 inline size-3.5" aria-hidden />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function FirstLine({ text }: { text: string }) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }

  return (
    <>
      <p className="border-l border-rule pl-3.5">{text}</p>
      <div className="mt-3 flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={copy}>
          {result === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
          Copy
        </Button>
        <span role="status" className="text-[13px] text-muted-foreground">
          {result === "copied" && "Copied"}
          {result === "failed" && "Couldn't copy. Select the text instead."}
        </span>
      </div>
    </>
  );
}

function Notes({
  lead,
  onSaved,
}: {
  lead: Lead;
  onSaved: (notes: string | undefined) => void;
}) {
  const saveNotes = useMutation(api.leads.updateLeadNotes);
  const [notes, setNotes] = useState(lead.notes ?? "");
  const [saved, setSaved] = useState(lead.notes ?? "");
  const [state, setState] = useState<"saving" | "saved" | "failed" | null>(null);

  async function save() {
    if (notes === saved) return;
    setState("saving");
    try {
      await saveNotes({ leadId: lead._id, notes });
      setSaved(notes);
      onSaved(notes.trim() || undefined);
      setState("saved");
    } catch {
      setState("failed");
    }
  }

  return (
    <>
      <textarea
        aria-label="Notes"
        className={TEXTAREA}
        value={notes}
        maxLength={5000}
        placeholder="Context for your team"
        onChange={(event) => {
          setNotes(event.target.value);
          setState(null);
        }}
        // Leaving the field saves, so closing the panel can't lose a note.
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === "Escape") event.currentTarget.blur();
        }}
      />
      <div className="mt-2 flex min-h-8 items-center gap-3">
        {notes !== saved && state !== "saving" && (
          <Button variant="outline" size="sm" onClick={save}>
            Save notes
          </Button>
        )}
        <span role="status" className="text-[13px] text-muted-foreground">
          {state === "saving" && "Saving"}
          {state === "saved" && "Saved"}
          {state === "failed" && (
            <span className={ERROR_TEXT}>
              Couldn&apos;t save the notes. Check your connection and try again.
            </span>
          )}
        </span>
      </div>
    </>
  );
}

export function LeadPanel({
  lead,
  onClose,
  onChange,
}: {
  lead: Lead | null;
  onClose: () => void;
  onChange: (lead: Lead) => void;
}) {
  const website = webHref(lead?.website);
  const post = webHref(lead?.postUrl);

  return (
    <Overlay
      open={lead !== null}
      onOpenChange={(open) => !open && onClose()}
      frame="right"
      title={lead ? leadTitle(lead) : "Lead"}
      description={
        lead?.email && (
          <a
            href={`mailto:${lead.email}`}
            className="data text-[12px] hover:text-foreground hover:underline"
          >
            {lead.email}
          </a>
        )
      }
    >
      {lead && (
        <dl key={lead._id} className="divide-y divide-border">
          <Detail label="Status">
            <StatusSelect
              lead={lead}
              onChanged={(status) => onChange({ ...lead, status })}
            />
          </Detail>
          <Detail label="Analysis">
            <LeadAnalysis lead={lead} />
          </Detail>
          <Detail label="Outreach">
            <ul>
              {OUTREACH_STEPS.map((step) => (
                <li key={step.value} className="flex items-center justify-between gap-4">
                  {step.label}
                  <StepToggle
                    lead={lead}
                    step={step.value}
                    onChange={onChange}
                    className="min-w-20"
                  />
                </li>
              ))}
            </ul>
          </Detail>
          <Detail label="Next follow-up">
            <FollowUpInput lead={lead} onChange={onChange} />
          </Detail>
          <Detail label="Outcome">
            <OutcomeSelect lead={lead} onChange={onChange} />
          </Detail>
          {lead.reason && <Detail label="Reason">{lead.reason}</Detail>}
          {lead.firstLine && (
            <Detail label="First line">
              <FirstLine text={lead.firstLine} />
            </Detail>
          )}
          {lead.service && <Detail label="Service">{lead.service}</Detail>}
          {lead.fitScore !== undefined && (
            <Detail label="Fit score">
              <span className="data">{lead.fitScore} / 10</span>
            </Detail>
          )}
          {lead.category && <Detail label="Category">{lead.category}</Detail>}
          {lead.website && (
            <Detail label="Website">
              {website ? (
                <WebLink href={website}>
                  {lead.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}
                </WebLink>
              ) : (
                lead.website
              )}
            </Detail>
          )}
          {lead.phone && (
            <Detail label="Phone">
              <a href={`tel:${lead.phone}`} className="data underline">
                {lead.phone}
              </a>
            </Detail>
          )}
          {lead.address && <Detail label="Address">{lead.address}</Detail>}
          {post && (
            <Detail label="Found on">
              <WebLink href={post}>
                {lead.foundOn === "maps"
                  ? "Google Maps"
                  : lead.foundOn === "hn"
                    ? "Hacker News post"
                    : "Original post"}
              </WebLink>
              {lead.author && ` by ${lead.author}`}
            </Detail>
          )}
          {lead.contactRoute && (
            <Detail label="Contact by">{lead.contactRoute}</Detail>
          )}
          <Detail label="Notes">
            <Notes
              lead={lead}
              onSaved={(notes) => onChange({ ...lead, notes })}
            />
          </Detail>
          {lead.conversationId && (
            <Detail label="Chat">
              <Link
                href={`/dashboard/inbox?conversation=${lead.conversationId}`}
                className="underline"
              >
                Open conversation
              </Link>
            </Detail>
          )}
          <Detail label="Source">{sourceLabel(lead.source)}</Detail>
          <Detail label="Added">
            <span className="data text-[12px]">
              {formatDay(lead.createdAt)} {new Date(lead.createdAt).getFullYear()}{" "}
              {formatTime(lead.createdAt)}
            </span>
          </Detail>
        </dl>
      )}
    </Overlay>
  );
}
