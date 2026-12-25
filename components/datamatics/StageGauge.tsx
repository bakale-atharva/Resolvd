export type Stage = "unstarted" | "started" | "completed";

const FILLED: Record<Stage, number> = { unstarted: 2, started: 3, completed: 5 };

/**
 * Five-cell status mark. Decorative by default: pair it with the status name
 * in text, or pass `label` where there is no text beside it.
 */
export function StageGauge({ stage, label }: { stage: Stage; label?: string }) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="inline-flex shrink-0 gap-[2px]"
    >
      {[0, 1, 2, 3, 4].map((cell) => (
        <span
          key={cell}
          className="h-[7px] w-[9px]"
          style={{
            background:
              cell < FILLED[stage]
                ? `var(--state-${stage})`
                : "color-mix(in srgb, currentColor 16%, transparent)",
          }}
        />
      ))}
    </span>
  );
}
