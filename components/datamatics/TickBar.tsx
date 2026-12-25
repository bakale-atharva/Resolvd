import { cn } from "@/lib/utils";

export function TickBar({
  value,
  max,
  label,
  ticks = 40,
}: {
  value: number;
  max: number;
  label: string;
  ticks?: number;
}) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const filled = Math.round((percent / 100) * ticks);
  const used = percent >= 90 ? "bg-destructive" : "bg-current";
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={Math.min(value, max)}
      aria-valuemin={0}
      aria-valuemax={max}
      className="flex h-3 min-w-16 flex-1 items-stretch justify-between"
    >
      {Array.from({ length: ticks }, (_, i) => (
        <span key={i} className={cn("w-px", i < filled ? used : "bg-rule")} />
      ))}
    </div>
  );
}
