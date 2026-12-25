import { StageGauge, type Stage } from "@/components/datamatics/StageGauge";

const STATES: Record<string, { stage: Stage; label: string }> = {
  ready: { stage: "completed", label: "Ready" },
  processing: { stage: "started", label: "Processing" },
  pending: { stage: "unstarted", label: "Waiting" },
};

/** Where a document, website or crawled page is in being indexed. */
export function SourceState({ status }: { status: string }) {
  const state = STATES[status];
  return (
    <span className="data inline-flex shrink-0 items-center gap-2 text-[11px]">
      {state ? (
        <>
          <StageGauge stage={state.stage} />
          {state.label}
        </>
      ) : (
        <span className="inline-flex items-center gap-2 text-destructive group-focus-visible:text-background">
          <span aria-hidden className="size-[7px] bg-current" />
          Failed
        </span>
      )}
    </span>
  );
}
