"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { formatDay } from "@/components/datamatics/format";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { patchCachedLead } from "./cachedLeads";
import {
  isFollowUpDue,
  LEAD_OUTCOMES,
  leadTitle,
  OUTREACH_STEPS,
  withStep,
  type Lead,
  type LeadOutcome,
  type OutreachStep,
} from "./leadMeta";

interface ControlProps {
  lead: Lead;
  /** Told at once about an edit, and again with the old lead if it fails. */
  onChange?: (lead: Lead) => void;
}

const FIELD =
  "h-8 min-w-0 border border-transparent bg-transparent text-foreground outline-none hover:border-rule focus:border-ring focus-visible:outline-1 focus-visible:outline-ring aria-invalid:border-destructive";

/** Runs a save, undoing the shown edit and reporting when it fails. */
function useSave({ lead, onChange }: ControlProps) {
  const [failed, setFailed] = useState(false);
  async function save(next: Lead, run: () => Promise<unknown>) {
    setFailed(false);
    onChange?.(next);
    try {
      await run();
      return true;
    } catch {
      onChange?.(lead);
      setFailed(true);
      return false;
    }
  }
  return { failed, save };
}

function SaveError({ failed }: { failed: boolean }) {
  return (
    <span role="status" className="text-[12px] text-destructive">
      {failed && "Not saved"}
    </span>
  );
}

export function StepToggle({
  lead,
  onChange,
  step,
  className,
}: ControlProps & { step: OutreachStep; className?: string }) {
  const { failed, save } = useSave({ lead, onChange });
  const setStep = useMutation(api.leads.setOutreachStep).withOptimisticUpdate(
    (store, args) =>
      patchCachedLead(store, args.leadId, (l) => withStep(l, args.step, args.done)),
  );
  const doneAt = lead.outreach?.[step];
  const done = doneAt !== undefined;
  const label = OUTREACH_STEPS.find((s) => s.value === step)!.label;

  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={`${label}, ${leadTitle(lead)}${done ? `, done ${formatDay(doneAt)}` : ""}`}
      title={
        done
          ? `${label}: ${new Date(doneAt).toLocaleString("en-GB")}. Click to clear`
          : `Mark "${label}" done today`
      }
      onClick={() =>
        save(withStep(lead, step, !done), () =>
          setStep({ leadId: lead._id, step, done: !done }),
        )
      }
      className={cn(
        "data flex h-8 cursor-pointer items-center gap-2 text-left text-[12px] whitespace-nowrap",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-[9px] shrink-0 border",
          done ? "border-foreground bg-foreground" : "border-muted-foreground",
        )}
      />
      {failed ? (
        <SaveError failed />
      ) : (
        done && <span>{formatDay(doneAt)}</span>
      )}
    </button>
  );
}

export function FollowUpInput({ lead, onChange }: ControlProps) {
  const { failed, save } = useSave({ lead, onChange });
  const [draft, setDraft] = useState<string | null>(null);
  const update = useMutation(api.leads.updateLeadTracking).withOptimisticUpdate(
    (store, args) =>
      patchCachedLead(store, args.leadId, (l) => ({
        ...l,
        nextFollowUp: args.nextFollowUp ?? undefined,
      })),
  );

  function saveDay(day: string | null) {
    if (day === (lead.nextFollowUp ?? null)) return;
    void save({ ...lead, nextFollowUp: day ?? undefined }, () =>
      update({ leadId: lead._id, nextFollowUp: day }),
    );
  }

  return (
    <span className="flex min-w-0 items-center gap-2">
      <input
        type="date"
        aria-label={`Next follow-up for ${leadTitle(lead)}`}
        aria-invalid={failed || undefined}
        value={draft ?? lead.nextFollowUp ?? ""}
        max="2099-12-31"
        onChange={(event) => {
          const day = event.target.value;
          setDraft(day);
          // Typing a year passes through 0002, 0020 and 0202 first.
          if (day >= "2000") saveDay(day);
        }}
        onBlur={(event) => {
          if (draft === "" && !event.target.validity.badInput) saveDay(null);
          setDraft(null);
        }}
        className={cn(FIELD, "data w-[126px] text-[12px]")}
      />
      {failed ? (
        <SaveError failed />
      ) : (
        isFollowUpDue(lead) && (
          <span className="text-[12px] font-semibold">Due</span>
        )
      )}
    </span>
  );
}

export function OutcomeSelect({ lead, onChange }: ControlProps) {
  const { failed, save } = useSave({ lead, onChange });
  const update = useMutation(api.leads.updateLeadTracking).withOptimisticUpdate(
    (store, args) =>
      patchCachedLead(store, args.leadId, (l) => ({
        ...l,
        outcome: args.outcome ?? undefined,
      })),
  );

  return (
    <span className="flex min-w-0 items-center gap-2">
      <select
        aria-label={`Outcome for ${leadTitle(lead)}`}
        aria-invalid={failed || undefined}
        value={lead.outcome ?? ""}
        onChange={(event) => {
          const outcome = (event.target.value || null) as LeadOutcome | null;
          void save({ ...lead, outcome: outcome ?? undefined }, () =>
            update({ leadId: lead._id, outcome }),
          );
        }}
        className={cn(
          FIELD,
          "cursor-pointer text-[13px] [&>option]:bg-popover [&>option]:text-popover-foreground",
        )}
      >
        <option value="">Not set</option>
        {LEAD_OUTCOMES.map((outcome) => (
          <option key={outcome.value} value={outcome.value}>
            {outcome.label}
          </option>
        ))}
      </select>
      <SaveError failed={failed} />
    </span>
  );
}

/** The lead's note on one line. The lead panel has room for long ones. */
export function NoteInput({ lead }: { lead: Lead }) {
  const { failed, save } = useSave({ lead });
  const [draft, setDraft] = useState<string | null>(null);
  const update = useMutation(api.leads.updateLeadNotes).withOptimisticUpdate(
    (store, args) =>
      patchCachedLead(store, args.leadId, (l) => ({
        ...l,
        notes: args.notes.trim() || undefined,
      })),
  );

  async function saveDraft() {
    if (draft === null) return;
    if (draft.trim() === (lead.notes ?? "")) {
      setDraft(null);
      return;
    }
    const saved = await save(lead, () =>
      update({ leadId: lead._id, notes: draft }),
    );
    // A note that didn't save stays in the field, unless it was edited since.
    if (saved) setDraft((current) => (current === draft ? null : current));
  }

  return (
    <span className="flex min-w-0 items-center gap-2">
      {/* A textarea, because a text input would drop a note's line breaks. */}
      <textarea
        rows={1}
        aria-label={`Note for ${leadTitle(lead)}`}
        aria-invalid={failed || undefined}
        title={lead.notes}
        value={draft ?? lead.notes ?? ""}
        maxLength={5000}
        placeholder="Add a note"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={saveDraft}
        onKeyDown={(event) => {
          if (event.key === "Escape" || (event.key === "Enter" && !event.shiftKey)) {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        className={cn(
          FIELD,
          "w-full resize-none overflow-hidden px-2 text-[13px] leading-[30px] placeholder:text-muted-foreground",
        )}
      />
      <SaveError failed={failed} />
    </span>
  );
}
