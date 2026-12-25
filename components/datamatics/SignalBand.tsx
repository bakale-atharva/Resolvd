import { GUTTER } from "./styles";

const SCAN_LINES =
  "repeating-linear-gradient(90deg, var(--border) 0 1px, transparent 1px 6px)";

export function ScanLines({ className }: { className?: string }) {
  return (
    <div aria-hidden className={className} style={{ background: SCAN_LINES }} />
  );
}

/**
 * Activity as hairline bars. `output` draws full height in ink, `input` three
 * quarters at 55%. Pass undefined while loading: only the scan lines show.
 */
export function SignalBand({
  input,
  output,
  labels,
  summary,
}: {
  input?: number[];
  output?: number[];
  labels: string[];
  summary: string;
}) {
  const buckets = output?.length ?? 1;
  return (
    <figure aria-label={summary} className={GUTTER}>
      <div className="relative h-16 overflow-hidden border-y border-rule">
        <ScanLines className="absolute inset-0 opacity-40" />
        <svg
          aria-hidden
          viewBox={`0 0 ${buckets} 100`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full text-foreground"
          fill="currentColor"
        >
          {input?.map(
            (n, i) =>
              n > 0 && (
                <rect
                  key={`in-${i}`}
                  x={i}
                  y={25}
                  width={Math.min(1, 0.35 * n)}
                  height={75}
                  opacity={0.55}
                />
              ),
          )}
          {output?.map(
            (n, i) =>
              n > 0 && (
                <rect
                  key={`out-${i}`}
                  x={i + 0.5}
                  y={0}
                  width={Math.min(1, 0.35 * n)}
                  height={100}
                />
              ),
          )}
        </svg>
      </div>
      <figcaption className="signal-label flex h-5 items-end justify-between text-[10px]">
        {labels.map((label, i) => (
          <span
            key={label + i}
            className={i === labels.length - 1 ? "text-foreground" : undefined}
          >
            {label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
