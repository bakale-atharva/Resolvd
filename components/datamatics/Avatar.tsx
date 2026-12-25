import { cn } from "@/lib/utils";

const GREYS = ["#262626", "#3d3d3d", "#525252", "#171717"];

function greyFor(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return GREYS[hash % GREYS.length];
}

/** People are round, bots are square. */
export function Avatar({
  id,
  name,
  size = 22,
  bot = false,
}: {
  id: string;
  name: string;
  size?: number;
  bot?: boolean;
}) {
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden
      className={cn(
        "data inline-grid shrink-0 place-items-center text-white ring-1 ring-rule",
        bot ? "rounded-lg" : "rounded-full",
      )}
      style={{
        width: size,
        height: size,
        background: greyFor(id),
        fontSize: Math.max(9, size * 0.36),
      }}
    >
      {initials || "?"}
    </span>
  );
}
