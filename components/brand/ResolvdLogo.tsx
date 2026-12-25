import { cn } from "@/lib/utils";

/** An R drawn as barcode bars on a 20x20 grid. Mirrored in app/icon.svg and public/logo.svg. */
const BARS = [
  { x: 0, y: 0, w: 2, h: 20 },
  { x: 3.5, y: 0, w: 1, h: 20 },
  { x: 6, y: 0, w: 2, h: 3.5 },
  { x: 6, y: 8.5, w: 2, h: 4 },
  { x: 9, y: 0, w: 2, h: 3.5 },
  { x: 9, y: 8.5, w: 2, h: 5.5 },
  { x: 12, y: 0, w: 2, h: 4 },
  { x: 12, y: 8, w: 2, h: 9 },
  { x: 15.5, y: 1, w: 1, h: 10 },
  { x: 15.5, y: 14, w: 1, h: 5.5 },
  { x: 18, y: 2.5, w: 2, h: 6.5 },
  { x: 18, y: 17, w: 2, h: 3 },
];

export function ResolvdLogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={cn("size-[18px] shrink-0", className)}
      aria-hidden="true"
    >
      {BARS.map((bar) => (
        <rect
          key={`${bar.x}-${bar.y}`}
          x={bar.x}
          y={bar.y}
          width={bar.w}
          height={bar.h}
        />
      ))}
    </svg>
  );
}

export function ResolvdLogo({
  className,
  markClassName,
  showWordmark = true,
}: {
  className?: string;
  markClassName?: string;
  showWordmark?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 text-[17px] leading-none font-semibold tracking-[-0.03em] text-foreground",
        className,
      )}
    >
      <ResolvdLogoMark className={markClassName} />
      {showWordmark && <span>Resolvd</span>}
    </span>
  );
}
